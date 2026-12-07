import {getCatalog} from './openrouter-server';
export async function modelsResponse(request:Request,fetcher:typeof fetch=fetch){
 const url=new URL(request.url), origin=request.headers.get('origin');
 const headers={'Cache-Control':'no-store'};
 if(origin&&origin!==url.origin)return Response.json({error:'허용되지 않은 출처입니다.'},{status:403,headers});
 try {return Response.json(await getCatalog(fetcher,url.searchParams.get('refresh')==='1'),{headers});}
 catch {return Response.json({error:'OpenRouter의 무료 모델 목록을 불러오지 못했습니다.'},{status:503,headers});}
}
