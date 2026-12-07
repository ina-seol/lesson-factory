import {useEffect,useState} from 'react';
import {getConnection,setConnection,clearConnection} from '../ai/connection';
import {clearPending,getLogs,getPending,getRouting,loadModels,runLive,saveRouting} from '../ai/routing-client';
import {validateResponse} from '../ai/provider';
import {type Routing,type FreeModel} from '../ai/routing';

export function AIConnectionSettings(){
 const initial=getConnection();
 const [endpoint,setEndpoint]=useState(initial.endpoint),[token,setToken]=useState(initial.accessToken),[message,setMessage]=useState('');
 const [policy,setPolicy]=useState(getRouting),[models,setModels]=useState<FreeModel[]>([]),[at,setAt]=useState(0),[catalogMessage,setCatalogMessage]=useState(''),[busy,setBusy]=useState(false),[retrying,setRetrying]=useState(false),[pending,setPending]=useState(getPending),[logs,setLogs]=useState(getLogs);
 async function catalog(force:boolean){setBusy(true);setCatalogMessage('');try{const result=await loadModels(force);setModels(result.models);setAt(result.at);}catch(e){setCatalogMessage(e instanceof Error?e.message:'무료 모델을 불러오지 못했습니다.');}finally{setBusy(false);}}
 useEffect(()=>{void catalog(false);},[]);
 function change(next:Routing){saveRouting(next);setPolicy(next);}
 function move(id:string,delta:number){const list=[...policy.priority],i=list.indexOf(id),j=i+delta;if(i<0||j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];change({...policy,priority:list});}
 async function retry(){if(!pending)return;setRetrying(true);setMessage('');
  try{await runLive(pending.request,validateResponse,true);setMessage('재생성했습니다. 원래 수업 화면에서 같은 자료 만들기를 누르면 결과를 적용합니다.');}catch(e){setMessage(e instanceof Error?e.message:'재시도에 실패했습니다.');}
  finally{setRetrying(false);setLogs(getLogs());setPending(getPending());}
 }
 return <section className="editor-section"><h2>AI 서버 및 모델</h2>
  <p>GitHub Pages에서는 수업용 AI 서버의 주소와 접속 암호를 입력하세요. 공급자 API 키는 서버 환경변수에 보관합니다.</p>
  <label className="field">AI 서버 주소<input type="url" placeholder="https://lesson-factory-api.example.workers.dev" value={endpoint} onChange={e=>setEndpoint(e.target.value)}/></label>
  <label className="field">서버 접속 암호<input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)}/></label>
  <p>이 브라우저에 접속 암호를 저장합니다. 개인 기기에서 사용하세요.</p>
  <div className="inline"><button className="btn" onClick={()=>{try{setConnection(endpoint,token);setMessage('연결 설정을 저장했습니다.');void catalog(true);}catch(e){setMessage(e instanceof Error?e.message:'설정을 확인해 주세요.');}}}>연결 설정 저장</button>
  <button className="btn" onClick={()=>{try{clearConnection();setEndpoint('');setToken('');setMessage('연결을 삭제했습니다.');}catch{setMessage('연결을 삭제하지 못했습니다.');}}}>저장된 연결 삭제</button></div>
  <label className="field">실제 AI 생성 경로<select value={policy.mode} onChange={e=>change({...policy,mode:e.target.value as Routing['mode']})}><option value="legacy">기존 서버 기본 모델</option><option value="free">OpenRouter 무료 모델만</option><option value="primary-free">기본 모델 우선 · 실패 시 무료 모델</option></select></label>
  <p>무료 모드는 입력·출력 토큰 가격이 모두 0인 모델을 사용합니다. 기본 모델 우선 모드는 서버 관리자가 지정한 첫 모델에서 비용이 발생할 수 있습니다.</p>
  <label><input type="checkbox" checked={policy.router} onChange={e=>change({...policy,router:e.target.checked})}/> OpenRouter 무료 자동 선택기(openrouter/free) 허용</label>
  <h3>무료 모델 우선순위</h3><p>목록의 위에서부터 시도합니다. 서버 관리자가 지정한 우선순위가 먼저 적용됩니다.</p>
  <ol>{policy.priority.map((id,i)=><li key={id}><code>{id}</code>{' '}
    <button className="btn" aria-label={id+' 위로'} disabled={!i} onClick={()=>move(id,-1)}>위로</button>{' '}
    <button className="btn" aria-label={id+' 아래로'} disabled={i+1===policy.priority.length} onClick={()=>move(id,1)}>아래로</button>{' '}
    <button className="btn" onClick={()=>change({...policy,priority:policy.priority.filter(x=>x!==id)})}>제외</button></li>)}</ol>
  <button className="btn" disabled={busy} onClick={()=>void catalog(true)}>{busy?'목록 확인 중…':'무료 모델 목록 새로고침'}</button>
  {at>0&&<small> {models.length}개 · {new Date(at).toLocaleTimeString('ko-KR')} 확인 · 15분 캐시</small>}
  <p role="status">{catalogMessage}</p>
  <details><summary>모델 ID와 지원 기능 보기</summary>{models.map(m=><article key={m.id}><p><strong>{m.name}</strong><br/><code>{m.id}</code><br/>
    입력 {m.input.join(', ')||'미공개'} · 출력 {m.output.join(', ')||'미공개'} · 컨텍스트 {m.context.toLocaleString()} 토큰 · JSON {m.parameters.includes('response_format')?'지원':'미표시'} · 구조화 출력 {m.parameters.includes('structured_outputs')?'지원':'미표시'}</p>
    <button className="btn" disabled={policy.priority.includes(m.id)||!m.input.includes('text')||!m.output.includes('text')} onClick={()=>change({...policy,priority:[...policy.priority,m.id]})}>우선순위에 추가</button>
  </article>)}</details>
  <h3>최근 생성 기록</h3>{logs.length?<ol>{logs.map((l,i)=><li key={i}>{new Date(l.time).toLocaleTimeString('ko-KR')} · {l.outcome==='success'?'성공':'실패'} · {l.model}{l.actual&&' → '+l.actual} · {l.reason}</li>)}</ol>:<p>이 탭에서 실행한 모델 기록이 없습니다.</p>}
  {pending&&<div className="notice"><strong>{pending.ready?'적용 대기 중인 자료':'임시 저장된 생성 요청'}</strong><p>이 탭에서 최대 24시간 보관합니다.</p>
   {pending.ready?<a className="btn" href={pending.route.startsWith('#/')?pending.route:'#/home'}>수업 화면으로 돌아가기</a>:<button className="btn" disabled={retrying} onClick={retry}>{retrying?'다시 생성 중…':'저장된 요청 재시도'}</button>}
   <button className="btn" disabled={retrying} onClick={()=>{clearPending();setPending(undefined);}}>임시 요청 지우기</button></div>}
  <p role="status">{message}</p>
 </section>;
}
