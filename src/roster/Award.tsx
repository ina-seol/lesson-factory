'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {getRoster,rosterActions,useRoster} from './store';
export type AwardRequest={reason:string;classId?:string;students?:string[]};
export function requestAward(reason:string,students?:string[],classId?:string){
 window.dispatchEvent(new CustomEvent<AwardRequest>('dodam:award',{detail:{reason,students,classId}}));
}
export function AwardButton({reason}:{reason:string}){
 return <button type="button" className="btn rr-award-button" onClick={()=>requestAward(reason)}>포인트 지급</button>;
}
export function AwardHost(){
 const [request,setRequest]=useState<AwardRequest|null>(null);
 useEffect(()=>{
  const open=(raw:Event)=>{const item=(raw as CustomEvent<AwardRequest>).detail;if(typeof item?.reason!=='string')return;
   const state=getRoster();setRequest({...item,classId:item.classId||state.activeClassId});};
  window.addEventListener('dodam:award',open);return()=>window.removeEventListener('dodam:award',open);
 },[]);
 return request?<AwardDialog key={request.classId} request={request} close={()=>setRequest(null)}/>:null;
}
function AwardDialog({request,close}:{request:AwardRequest;close:()=>void}){
 const state=useRoster(),cls=state.classes.find(c=>c.id===request.classId);
 const ref=useRef<HTMLDialogElement>(null);
 const [selected,setSelected]=useState(new Set(request.students)),[points,setPoints]=useState('10'),[message,setMessage]=useState(''),[complete,done]=useState(false);
 useEffect(()=>{const d=ref.current;d?.showModal();return()=>d?.close();},[]);
 const valid=cls?.students.filter(s=>selected.has(s.id))||[];
 function award(){
  if(!cls)return;
  const amount=Number(points);
  if(!Number.isSafeInteger(amount)||amount<=0||amount%10){setMessage('10점 단위의 양수를 입력하세요.');return;}
  try{rosterActions.award(cls.id,valid.map(s=>s.id),amount,request.reason);done(true);setMessage(valid.length+'명에게 '+amount+'점씩 지급했습니다.');}catch(e){setMessage((e as Error).message);}
 }
 const root=document.fullscreenElement;
 return createPortal(<dialog ref={ref} className="rr-dialog" aria-label="활동 포인트 지급" onCancel={e=>{e.preventDefault();close();}}>
 <header><div><small>{cls?.name} · {request.reason}</small><h2>활동 포인트 지급</h2></div><button onClick={close}>닫기</button></header>
 {!complete&&cls&&<><div className="rr-toolbar"><button onClick={()=>setSelected(new Set(cls.students.map(s=>s.id)))}>전체 선택</button><button onClick={()=>setSelected(new Set())}>선택 해제</button><strong>{valid.length}명 선택</strong></div>
 <div className="rr-picks">{cls.students.map(s=><button key={s.id} aria-pressed={selected.has(s.id)} onClick={()=>setSelected(old=>{const next=new Set(old);if(next.has(s.id))next.delete(s.id);else next.add(s.id);return next;})}>{s.number} · {s.name}</button>)}</div>
 {!cls.students.length&&<p>학급 관리에서 학생을 등록하세요.</p>}
 <footer><div className="rr-row" aria-label="지급 점수">{[10,20,50].map(n=><button type="button" key={n} aria-pressed={Number(points)===n} onClick={()=>setPoints(String(n))}>{n}점</button>)}</div><label>한 명당 <input type="number" min="10" step="10" value={points} onChange={e=>setPoints(e.target.value)}/> 점</label><button className="rr-primary" onClick={award} disabled={!valid.length}>선택 학생에게 지급</button></footer></>}
 <p role="status">{!cls?'대상 학급을 찾을 수 없습니다.':message}</p>
 </dialog>,root&&!(root instanceof HTMLIFrameElement)?root:document.body);
}
