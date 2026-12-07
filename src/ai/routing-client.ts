import {getAIRequestTarget} from './connection';
import {catalogURL,parseCatalog,parseRouting,ttl,type Routing,type FreeModel,type ModelAttempt} from './routing';
import {requestSchema,type AIRequest} from '../model/schema';

const configKey='dodam-ai-routing.v1', catalogKey='dodam-ai-free-catalog.v1', logsKey='dodam-ai-attempts.v1', pendingKey='dodam-ai-last-request.v1';
type Catalog={at:number;models:FreeModel[]};
type RecordLog=ModelAttempt & {time:string};
type Pending={id:string;request:AIRequest;route:string;at:number;ready?:{data:unknown}};
function read<T>(key:string,session=false):T|undefined {
 try{return JSON.parse((session?sessionStorage:localStorage).getItem(key)||'null')??undefined;}catch{return undefined;}
}
function write(key:string,value:unknown,session=false) {
 try{const store=session?sessionStorage:localStorage;if(value===undefined)store.removeItem(key);else store.setItem(key,JSON.stringify(value));}catch{/* Generation remains available with browser storage disabled. */}
}
export const getRouting=()=>parseRouting(read(configKey));
export const saveRouting=(policy:Routing)=>write(configKey,parseRouting(policy));
export const getLogs=():RecordLog[]=>{const value=read<RecordLog[]>(logsKey,true);return Array.isArray(value)?value:[];};
export function getPending():Pending|undefined{
 const item=read<Pending>(pendingKey,true);
 return item&&Date.now()-item.at<24*60*60*1000&&requestSchema.safeParse(item.request).success?item:undefined;
}
export const clearPending=()=>write(pendingKey,undefined,true);
let loading:Promise<Catalog>|undefined;
export async function loadModels(force=false):Promise<Catalog>{
 const cached=read<Catalog>(catalogKey);
 if(!force&&cached&&Array.isArray(cached.models)&&Date.now()-cached.at<ttl)return cached;
 if(loading)return loading;
 loading=(async()=>{
  let url=catalogURL,headers:Record<string,string>={};
  try{const t=getAIRequestTarget();url=t.url+'/models'+(force?'?refresh=1':'');headers=t.headers;}catch{/* Public catalog is accessible before connecting a gateway. */}
  const response=await fetch(url,{headers,signal:AbortSignal.timeout(12000),cache:'no-store'});
  if(!response.ok)throw new Error('모델 목록 조회 실패 ('+response.status+'). 서버 연결 설정을 확인해 주세요.');
  const raw=await response.json();
  const catalog=url===catalogURL?{at:Date.now(),models:parseCatalog(raw)}:raw as Catalog;
  if(!Number.isFinite(catalog.at)||!Array.isArray(catalog.models))throw new Error('모델 목록의 형식이 올바르지 않습니다.');
  write(catalogKey,catalog);return catalog;
 })();
 try{return await loading;}finally{loading=undefined;}
}

type Validate=(r:AIRequest,data:unknown)=>unknown;
async function send(request:AIRequest,policy:Routing,validate:Validate) {
 const target=getAIRequestTarget();
 const response=await fetch(target.url,{method:'POST',headers:target.headers,body:JSON.stringify({...request,routing:policy}),signal:AbortSignal.timeout(100000)});
 const result=await response.json().catch(()=>null) as {model?:string;data?:unknown;error?:string;attempts?:ModelAttempt[]}|null;
 if(!result||typeof result!=='object')throw new Error('AI 서버 응답을 읽을 수 없습니다.');
 const time=new Date().toISOString();
 if(Array.isArray(result.attempts)){
  const attempts:RecordLog[]=result.attempts.filter((a:ModelAttempt)=>a&&typeof a.model==='string'&&['success','failure'].includes(a.outcome)).map((a:ModelAttempt)=>({model:a.model,actual:a.actual,reason:a.reason,outcome:a.outcome,time}));
  write(logsKey,[...attempts.reverse(),...getLogs()].slice(0,60),true);
 }
 if(!response.ok)throw new Error(typeof result.error==='string'?result.error:'AI 생성에 실패했습니다.');
 const data=validate(request,result.data);
 if(result.model && typeof window!=='undefined')window.dispatchEvent(new CustomEvent('lesson-ai-model',{detail:String(result.model)}));
 return data;
}
export async function runLive(raw:AIRequest,validate:Validate,recovery=false):Promise<unknown>{
 const policy=getRouting();
 const parsed=requestSchema.parse(raw);
 const request=policy.mode!=='legacy'&&parsed.action==='lesson'?{...parsed,input:{...parsed.input,notes:''}}:parsed;
 const previous=getPending();
 const same=JSON.stringify(request)===JSON.stringify(previous?.request);
 if(!recovery && same && previous?.ready){const data=validate(request,previous.ready.data);clearPending();return data;}
 const pending:Pending={id:crypto.randomUUID?.()||Math.random().toString(36),request,route:recovery&&previous?previous.route:typeof window==='undefined'?'':window.location.hash,at:Date.now()};
 write(pendingKey,pending,true);
 try{
  const data=await send(request,policy,validate);
  if(getPending()?.id===pending.id){
   if(recovery)write(pendingKey,{...pending,ready:{data}},true);else clearPending();
  }
  return data;
 }catch(error){
  if(error instanceof TypeError||error instanceof Error&&['AbortError','TimeoutError'].includes(error.name))throw new Error('AI 서버 연결이 끊겼습니다. 설정에서 저장된 요청을 다시 시도할 수 있습니다.');
  throw error;
 }
}
