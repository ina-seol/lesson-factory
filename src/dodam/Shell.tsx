'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import type {Lesson} from '../model/schema';
import {Kit} from './Kit';
import {Roster} from '../roster/Roster';
import {Stats} from '../roster/Stats';
import {getRoster,useRoster} from '../roster/store';
import {AwardButton,requestAward} from '../roster/Award';
type Mode='prep'|'live'|'roster';
type WidgetWindow=Window&{dodamClassroom?:{
 current:()=>{id:string;title:string;students:{id:string;label:string}[]}|null;
 award:(reason:string,classId?:string,students?:string[])=>void;
}};
function Widget(){
 const state=useRoster(),frame=useRef<HTMLIFrameElement>(null);
 const selected=state.classes.find(c=>c.id===state.activeClassId);
 function connect(){
  const win=frame.current?.contentWindow as WidgetWindow|null;
  if(!win)return;
  win.dodamClassroom={
   current:()=>{
    const data=getRoster(),cls=data.classes.find(c=>c.id===data.activeClassId);
    return cls&&cls.students.length?{id:cls.id,title:cls.name,students:cls.students.map(s=>({id:s.id,label:s.number+'번 '+s.name}))}:null;
   },
   award:async(reason,classId,students)=>{
    if(document.fullscreenElement===frame.current)await document.exitFullscreen().catch(()=>{});
    requestAward(reason,students,classId);
   }
  };
  win.dispatchEvent(new Event('dodam:class'));
 }
 useEffect(()=>{connect();},[selected]);
 return <iframe ref={frame} title="도담 영어교실 위젯" onLoad={connect} src={new URL('./widget.html',import.meta.url).href} allow="fullscreen; autoplay" allowFullScreen/>;
}
export function Shell({children,lessons,active,home}:{children:ReactNode;lessons:Lesson[];active?:Lesson;home:()=>void}){
 const [mode,setMode]=useState<Mode>('prep'),[opened,setOpened]=useState(false),[shelf,setShelf]=useState(false),[choice,setChoice]=useState(''),[stats,setStats]=useState(false);
 const chosen=lessons.find(l=>l.id===choice)||active||lessons[0];
 return <div className="dd-shell"><header className="dd-nav"><button className="dd-logo" onClick={()=>{setMode('prep');home();}}><span>✦</span> 도담 영어교실</button>
 <nav aria-label="교실 모드"><button aria-pressed={mode==='prep'} onClick={()=>setMode('prep')}>수업 준비</button><button aria-pressed={mode==='live'} onClick={()=>{setOpened(true);setMode('live');}}>수업 진행</button><button aria-pressed={mode==='roster'} onClick={()=>setMode('roster')}>학급 관리</button></nav>
 {mode==='live'&&<div className="rr-live-actions"><AwardButton reason="수업 참여"/><button className="dd-shelf-toggle" aria-expanded={shelf} onClick={()=>setShelf(!shelf)}>수업 자료 {shelf?'닫기':'열기'}</button></div>}</header>
 <div hidden={mode!=='prep'}>{children}</div>
 {mode==='roster'&&<main className="rr-main"><nav aria-label="학급 관리 메뉴" className="rr-switch"><button aria-pressed={!stats} onClick={()=>setStats(false)}>학급 대시보드</button><button aria-pressed={stats} onClick={()=>setStats(true)}>포인트 통계</button></nav>{stats?<Stats/>:<Roster/>}</main>}
 {opened&&<section hidden={mode!=='live'} className="dd-live">{shelf&&<div className="dd-shelf"><label>수업 선택 <select value={chosen?.id||''} onChange={e=>setChoice(e.target.value)}>{lessons.map(l=><option value={l.id} key={l.id}>{l.blueprint.meta.lessonTitle}</option>)}</select></label>{chosen?<Kit key={chosen.id} lesson={chosen} compact/>:<p>수업 준비에서 새 수업을 만들거나 수업 백업을 불러오세요.</p>}</div>}<Widget/></section>}</div>;
}
