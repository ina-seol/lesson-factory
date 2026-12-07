export type Routing = {mode:'legacy'|'free'|'primary-free';priority:string[];router:boolean};
export type FreeModel = {id:string;name:string;context:number;input:string[];output:string[];parameters:string[]};
export type ModelAttempt = {model:string;actual?:string;outcome:'success'|'failure';reason:string};
export const routingDefaults:Routing={mode:'legacy',priority:[],router:false};
export const catalogURL='https://openrouter.ai/api/v1/models';
export const ttl=15*60*1000;
const texts=(v:unknown):string[]=>Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[];

export function parseCatalog(payload:unknown):FreeModel[]{
 const rows=(payload as {data?:unknown[]})?.data;
 if(!Array.isArray(rows))throw new Error('무료 모델 목록의 형식을 확인할 수 없습니다.');
 const zero=(p:unknown)=>typeof p==='number'?p===0:typeof p==='string'&&/^0+(\.0+)?$/.test(p.trim());
 const seen=new Set<string>();
 return rows.flatMap(raw=>{
  const m=raw as {id?:string;name?:string;pricing?:Record<string,unknown>;context_length?:number;architecture?:{input_modalities?:string[];output_modalities?:string[]};supported_parameters?:string[]};
  if(!m?.id||seen.has(m.id)||!zero(m.pricing?.prompt)||!zero(m.pricing?.completion))return [];
  if(m.pricing?.request!=null&&!zero(m.pricing.request))return [];
  seen.add(m.id);
  return [{id:m.id,name:m.name||m.id,context:Number(m.context_length)||0,input:texts(m.architecture?.input_modalities),output:texts(m.architecture?.output_modalities),parameters:texts(m.supported_parameters)}];
 });
}
export function parseRouting(raw:unknown):Routing {
 const r=raw as Partial<Routing>|null;
 return {mode:r?.mode==='free'||r?.mode==='primary-free'?r.mode:'legacy',priority:[...new Set(texts(r?.priority).map(id=>id.trim()).filter(Boolean))].slice(0,30),router:r?.router===true};
}
export function rankedModels(catalog:FreeModel[],policy:Routing):FreeModel[]{
 const eligible=catalog.filter(m=>m.input.includes('text')&&m.output.includes('text')&&(m.id!=='openrouter/free'||policy.router));
 const ranked=[...policy.priority,...(policy.router?['openrouter/free']:[])];
 const score=(m:FreeModel)=>{const at=ranked.indexOf(m.id);return at>=0?at:ranked.length+(m.parameters.includes('response_format')?0:1);};
 return [...eligible].sort((a,b)=>score(a)-score(b)||b.context-a.context||a.id.localeCompare(b.id));
}
