'use client';
import {useState,type ReactNode} from 'react';
import type {Lesson} from '../model/schema';
import {Kit} from './Kit';
export function Shell({children,lessons,active,home}:{children:ReactNode;lessons:Lesson[];active?:Lesson;home:()=>void}){
 const [live,setLive]=useState(false),[opened,setOpened]=useState(false),[shelf,setShelf]=useState(false),[choice,setChoice]=useState('');
 const chosen=lessons.find(l=>l.id===choice)||active||lessons[0];
 return <div className="dd-shell"><header className="dd-nav"><button className="dd-logo" onClick={()=>{setLive(false);home();}}><span>✦</span> 도담 영어교실</button><nav aria-label="교실 모드"><button aria-pressed={!live} onClick={()=>setLive(false)}>수업 준비</button><button aria-pressed={live} onClick={()=>{setOpened(true);setLive(true);}}>수업 진행</button></nav>{live&&<button className="dd-shelf-toggle" aria-expanded={shelf} onClick={()=>setShelf(!shelf)}>수업 자료 {shelf?'닫기':'열기'}</button>}</header><div hidden={live}>{children}</div>
 {opened&&<section hidden={!live} className="dd-live">{shelf&&<div className="dd-shelf"><label>수업 선택 <select value={chosen?.id||''} onChange={e=>setChoice(e.target.value)}>{lessons.map(l=><option value={l.id} key={l.id}>{l.blueprint.meta.lessonTitle}</option>)}</select></label>{chosen?<Kit key={chosen.id} lesson={chosen} compact/>:<p>수업 준비에서 새 수업을 만들거나 수업 백업을 불러오세요.</p>}</div>}<iframe title="도담 영어교실 위젯" src={new URL('./widget.html',import.meta.url).href} allow="fullscreen; autoplay" allowFullScreen/></section>}</div>;
}
