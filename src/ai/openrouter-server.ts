import {catalogURL,parseCatalog,rankedModels,ttl,type FreeModel,type Routing,type ModelAttempt} from './routing';
import type {AIRequest} from '../model/schema';

type Env=Record<string,string|undefined>;
type Message={role:string;content:string};
type Validate=(r:AIRequest,complete:(messages:Message[])=>Promise<string>)=>Promise<unknown>;
type Candidate={id:string;free:boolean;service:'OpenRouter'|'Groq';key:string;url:string;json:boolean;limit?:number};
type Cached={at:number;models:FreeModel[]};
const catalogs=new WeakMap<typeof fetch,{cached?:Cached;pending?:Promise<Cached>}>();
export async function getCatalog(fetcher:typeof fetch,refresh=false):Promise<Cached>{
 let state=catalogs.get(fetcher);
 if(!state){state={};catalogs.set(fetcher,state);}
 if(!refresh&&state.cached&&Date.now()-state.cached.at<ttl)return state.cached;
 if(state.pending)return state.pending;
 const current=state;
 current.pending=(async()=>{
  const response=await fetcher(catalogURL,{signal:AbortSignal.timeout(8000),cache:'no-store'});
  if(!response.ok)throw new Error('무료 모델 목록을 가져오지 못했습니다.');
  const result={at:Date.now(),models:parseCatalog(await response.json())};
  current.cached=result;
  return result;
 })();
 try{return await current.pending;}finally{current.pending=undefined;}
}
class DispatchFailure extends Error {
 constructor(message:string,readonly retryOther:boolean,readonly status=502){super(message);}
}
function failure(status:number,body:unknown):DispatchFailure{
 const err=(body as {error?:{metadata?:Record<string,unknown>;message?:string}})?.error;
 const meta=err?.metadata;
 const text=[err?.message,meta?.limit_source,meta?.reason].filter(v=>typeof v==='string').join(' ').toLowerCase();
 const account=/account|daily|per.day|per_day|organization|workspace|credits?|budget|free-models-per-(?:day|min)|free model requests? per/.test(text);
 if(status===401||status===402||status===403||account)return new DispatchFailure('계정 인증·권한 또는 계정 전체 한도를 확인해 주세요 ('+status+').',false);
 if(status===429){
  const scoped=!!meta?.provider_name||/upstream|model.*(limit|capacity)|provider.*limit/.test(text);
  return new DispatchFailure(scoped?'이 모델의 사용 한도에 도달했습니다 (429).':'요청 한도에 도달했습니다 (429). 잠시 후 재시도해 주세요.',scoped);
 }
 if(status===404||status===408||status===503||status>=500)return new DispatchFailure('모델을 사용할 수 없거나 일시적인 서버 오류입니다 ('+status+').',true);
 return new DispatchFailure('모델이 요청을 처리하지 못했습니다 ('+status+').',false);
}
export async function dispatchRouted(r:AIRequest,options:Routing,env:Env,fetcher:typeof fetch,validate:Validate){
 const log:ModelAttempt[]=[];
 const respond=(body:object,status=200)=>Response.json({...body,attempts:log},{status,headers:{'Cache-Control':'no-store'}});
 if(!env.OPENROUTER_API_KEY && options.mode==='free')return respond({error:'서버에 OPENROUTER_API_KEY를 등록해 주세요.'},503);
 const primary:Candidate|undefined=env.OPENROUTER_PRIMARY_MODEL&&env.OPENROUTER_API_KEY
  ?{id:env.OPENROUTER_PRIMARY_MODEL,service:'OpenRouter',key:env.OPENROUTER_API_KEY,url:'https://openrouter.ai/api/v1/chat/completions',free:false,json:true}
  :env.AI_API_KEY?{id:env.AI_MODEL||'openai/gpt-oss-120b',service:'Groq',key:env.AI_API_KEY,url:(env.AI_BASE_URL||'https://api.groq.com/openai/v1').replace(/\/$/,'')+'/chat/completions',free:false,json:true}:undefined;
 if(primary&&!primary.url.startsWith('https://'))return respond({error:'AI 서버는 HTTPS 주소로 설정해 주세요.'},503);
 let calls=0;
 const tried=new Set<string>();
 async function attempt(c:Candidate):Promise<Response|null>{
  const target=c.service+' / '+c.id;
  tried.add(target);
  let actual:string|undefined;
  try {
   const data=await validate(r,async messages=>{
    if(calls>=4)throw new DispatchFailure('자동 시도 횟수를 모두 사용했습니다.',false);
    calls++;
    const body={model:c.id,messages,max_tokens:c.limit||6000,...(c.json?{response_format:{type:'json_object'}}:{}),...(c.free?{provider:{max_price:{prompt:0,completion:0,request:0}}}:{})};
    const response=await fetcher(c.url,{method:'POST',headers:{Authorization:'Bearer '+c.key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(18000)});
    const result=await response.json().catch(()=>null) as {model?:string;choices?:{message?:{content?:string}}[];error?:{code?:number}}|null;
    if(!response.ok||result?.error)throw failure(!response.ok?response.status:Number(result?.error?.code)||502,result);
    const value=result?.choices?.[0]?.message?.content;
    if(typeof value!=='string'||!value.trim())throw new DispatchFailure('모델에서 빈 응답을 받았습니다.',true);
    actual=typeof result?.model==='string'?result.model:c.id;
    return value;
   });
   log.push({model:target,actual,outcome:'success',reason:'자료 형식 검증 완료'});
   return respond({data,model:actual});
  } catch(e) {
   const reason=e instanceof DispatchFailure?e.message:e instanceof Error&&e.message.startsWith('AI 응답')?'자료 형식 검증 실패':'네트워크 또는 모델 응답 시간 초과';
   log.push({model:target,actual,outcome:'failure',reason});
   if(e instanceof DispatchFailure&&!e.retryOther)return respond({error:reason},e.status);
   return null;
  }
 }
 if(options.mode==='primary-free' && primary){const result=await attempt(primary);if(result)return result;}
 if(!env.OPENROUTER_API_KEY)return respond({error:'무료 대체 모델을 사용하려면 서버에 OPENROUTER_API_KEY를 등록해 주세요.'},503);
 let models:FreeModel[];
 try{models=(await getCatalog(fetcher)).models;}catch{return respond({error:'무료 모델 목록을 확인할 수 없습니다. 목록을 새로고침하고 다시 시도해 주세요.'},503);}
 const configured=(env.OPENROUTER_FREE_PRIORITY||'').split(',').map(id=>id.trim()).filter(Boolean);
 const free=rankedModels(models,{...options,priority:[...configured,...options.priority]});
 for(const m of free){
  if(calls>=4||log.length>=3)break;
  if(tried.has('OpenRouter / '+m.id))continue;
  const result=await attempt({id:m.id,service:'OpenRouter',key:env.OPENROUTER_API_KEY,url:'https://openrouter.ai/api/v1/chat/completions',free:true,json:m.parameters.includes('response_format'),limit:r.action==='extra'&&r.options.kind==='slides'?12000:6000});
  if(result)return result;
 }
 return respond({error:free.length?'사용 가능한 모델로 생성을 마치지 못했습니다. 잠시 후 저장된 요청을 다시 시도해 주세요.':'현재 사용할 수 있는 무료 텍스트 모델이 없습니다.'},503);
}
