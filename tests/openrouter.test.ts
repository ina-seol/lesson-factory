import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCatalog,rankedModels,parseRouting,catalogURL} from '../src/ai/routing';
import {getCatalog} from '../src/ai/openrouter-server';
import {gateway} from '../api-worker';
import {handleAI} from '../src/ai/server';
import {sampleIntake} from '../src/model/schema';
import {mockLesson} from '../src/ai/mock';
const model=(id:string,prompt='0',completion='0')=>({id,pricing:{prompt,completion},architecture:{input_modalities:['text','image'],output_modalities:['text']},context_length:65000,supported_parameters:['response_format','structured_outputs']});
const ids=['a/free','b/free','c/free','d/free','openrouter/free'];
const catalog={data:[model('charged','.0001'),...ids.map(id=>model(id))]};
const params={action:'lesson',input:{...sampleIntake,notes:'private-note',roster:[{name:'private-name'}]},routing:{mode:'free',priority:ids}};
const newRequest=(body:unknown=params)=>new Request('https://test.example/api/ai',{method:'POST',body:JSON.stringify(body)});
const ok=()=>Response.json({model:'resolved/model-id',choices:[{message:{content:JSON.stringify(mockLesson(sampleIntake))}}]});
test('catalog rejects missing or nonzero prices, unknown and disabled routes',()=>{
 const free=parseCatalog({data:[...catalog.data,model('missing','','0'),model('nan','NaN','0'),model('paid','0','0.001'),{...model('request-paid'),pricing:{prompt:'0',completion:'0',request:'1'}},model('zero-decimal','0.0000')]});
 assert.deepEqual(free.map(m=>m.id),[...ids,'zero-decimal']);
 assert.equal(free[0].context,65000);assert.ok(free[0].input.includes('image'));
 const ranked=rankedModels(free,parseRouting({mode:'free',priority:['paid','openrouter/free','b/free']}));
 assert.equal(ranked[0].id,'b/free');assert.ok(!ranked.some(m=>m.id==='openrouter/free'));
});
test('catalog cache reuses requests and imperative refresh replaces it',async()=>{
 let calls=0;const fetcher=async()=>{calls++;return Response.json(catalog);};
 await Promise.all([getCatalog(fetcher),getCatalog(fetcher)]);await getCatalog(fetcher);assert.equal(calls,1);
 await getCatalog(fetcher,true);assert.equal(calls,2);
});
test('both targets validate free models, enforce zero caps, strip unrelated student fields and report actual model',async()=>{
 const calls:string[]=[];const fetcher:typeof fetch=async(url,init)=>{
  if(String(url)===catalogURL)return Response.json(catalog);
  assert.equal(String(url),'https://openrouter.ai/api/v1/chat/completions');assert.equal(new Headers(init?.headers).get('Authorization'),'Bearer stub');
  const payload=JSON.parse(String(init?.body));assert.deepEqual(payload.provider.max_price,{prompt:0,completion:0,request:0});calls.push(payload.model);
  assert.doesNotMatch(JSON.stringify(payload),/private-note|private-name|roster/);return ok();
 };
 const env={OPENROUTER_API_KEY:'stub',APP_ACCESS_TOKEN:'teacher-proxy-password-with-length',OPENROUTER_FREE_PRIORITY:'c/free'};
 for(const resp of [await handleAI(newRequest(),env,fetcher),await gateway(new Request('https://test.example/api/ai',{method:'POST',headers:{origin:'https://ina-seol.github.io',Authorization:'Bearer '+env.APP_ACCESS_TOKEN},body:JSON.stringify(params)}),env,fetcher)]){
  assert.equal(resp.status,200);const out=await resp.json() as {model:string;attempts:{outcome:string}[]};assert.equal(out.model,'resolved/model-id');assert.equal(out.attempts[0].outcome,'success');
 }
 assert.deepEqual(calls,['c/free','c/free']);
});
test('rate limits distinguish model congestion from daily quota and auth; fallback has a bounded budget',async()=>{
 for(const [code,metadata,message,expected] of [
  [401,{},'invalid key',1],[402,{},'credit',1],[429,{},'daily account limit',1],[429,{},'too many requests',1],
  [429,{provider_name:'upstream'},'model rate limit',3],[503,{},'unavailable',3],
 ] as const){
  let calls=0;
  const fetcher:typeof fetch=async url=>{if(String(url)===catalogURL)return Response.json(catalog);calls++;return Response.json({error:{code,metadata,message}},{status:code});};
  const resp=await handleAI(newRequest(),{OPENROUTER_API_KEY:'stub'},fetcher);assert.notEqual(resp.status,200);assert.equal(calls,expected);
 }
});
test('primary then free uses only one explicitly configured paid candidate',async()=>{
 const calls:string[]=[];const fetcher:typeof fetch=async(url,init)=>{
  if(String(url)===catalogURL)return Response.json(catalog);
  const payload=JSON.parse(String(init?.body));calls.push(payload.model);
  if(calls.length===1){assert.equal(payload.provider,undefined);return new Response(null,{status:503});}
  assert.equal(payload.provider.max_price.prompt,0);return ok();
 };
 const resp=await handleAI(newRequest({...params,routing:{mode:'primary-free',priority:['b/free']}}),{OPENROUTER_API_KEY:'stub',OPENROUTER_PRIMARY_MODEL:'primary/paid'},fetcher);
 assert.equal(resp.status,200);assert.deepEqual(calls,['primary/paid','b/free']);
});
test('Pages model catalog requires the gateway bearer and returns cache metadata',async()=>{
 const url='https://example.org/api/ai/models?refresh=1',env={APP_ACCESS_TOKEN:'test-token-at-least-24-characters'};
 const headers={origin:'https://ina-seol.github.io'};
 const fetcher=async()=>Response.json(catalog);
 assert.equal((await gateway(new Request(url,{headers}),env,fetcher)).status,401);
 const res=await gateway(new Request(url,{headers:{...headers,authorization:'Bearer '+env.APP_ACCESS_TOKEN}}),env,fetcher);
 assert.equal(res.status,200);assert.equal((await res.json() as {models:unknown[]}).models.length,ids.length);
});
test('settings shows routing controls and recovery keeps a validated result across refresh without resending',async()=>{
 const {createElement}=await import('react');
 const {renderToStaticMarkup}=await import('react-dom/server');
 const {AIConnectionSettings}=await import('../src/components/AIConnectionSettings');
 const html=renderToStaticMarkup(createElement(AIConnectionSettings));assert.match(html,/OpenRouter 무료 모델만/);assert.match(html,/모델 ID와 지원 기능/);
 const client=await import('../src/ai/routing-client');
 const {validateResponse}=await import('../src/ai/provider');
 const local=new Map<string,string>(),session=new Map<string,string>();
 const memory=(m:Map<string,string>)=>({setItem:(k:string,v:string)=>m.set(k,v),getItem:(k:string)=>m.get(k)??null,removeItem:(k:string)=>m.delete(k)});
 const descriptors=['window','localStorage','sessionStorage','fetch'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)] as const);
 const set=(key:string,value:unknown)=>Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
 let calls=0;
 try{
  set('window',Object.assign(new EventTarget(),{location:{hash:'#/new',hostname:'teacher.example'}}));set('localStorage',memory(local));set('sessionStorage',memory(session));
  client.saveRouting(parseRouting(params.routing));
  set('fetch',async()=>{
   calls++;assert.ok(client.getPending(),'request is saved before transport starts');
   if(calls===1)throw new TypeError('offline');
   return Response.json({data:mockLesson(sampleIntake),model:'real/free',attempts:[{model:'real/free',actual:'real/free',outcome:'success',reason:'ok'}]});
  });
  const req={action:'lesson' as const,input:sampleIntake};
  await assert.rejects(client.runLive(req,validateResponse),/다시 시도/);assert.equal(client.getPending()?.route,'#/new');
  await client.runLive(client.getPending()!.request,validateResponse,true);assert.ok(client.getPending()?.ready);
  assert.deepEqual(await client.runLive(req,validateResponse),mockLesson(sampleIntake));assert.equal(calls,2);assert.equal(client.getPending(),undefined);assert.equal(client.getLogs()[0].actual,'real/free');
 }finally{for(const [key,old] of descriptors){if(old)Object.defineProperty(globalThis,key,old);else Reflect.deleteProperty(globalThis,key);}}
});
