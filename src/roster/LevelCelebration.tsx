import {useEffect,useRef,useState} from 'react';
import {useRoster,type RosterEvent} from './store';
import {growth} from './growth';
export function LevelCelebration(){
 const data=useRoster(),room=data.classes.find(c=>c.id===data.activeClassId);
 const [notice,setNotice]=useState<{id:string;rows:string[]}|null>(null);
 const box=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  setNotice(null);
  let timer:ReturnType<typeof setTimeout>,audio:AudioContext|undefined;
  const earned=(raw:Event)=>{
   const e=(raw as CustomEvent<RosterEvent>).detail;
   if(!room||room.hideLevels||room.id!==e.classId)return;
   const names=new Map(room.students.map(s=>[s.id,s.name]));
   const rows=e.changes.flatMap(c=>{const a=growth(c.before),b=growth(c.after);return b.level>a.level?[names.get(c.studentId)+' · Lv.'+a.level+' → Lv.'+b.level+' · '+b.title]:[];});
   if(!rows.length)return;
   setNotice({id:e.id,rows});clearTimeout(timer);timer=setTimeout(()=>setNotice(null),1850);
   if(room.levelSound)try{
    audio??=new AudioContext();const ctx=audio;
    void ctx.resume().then(()=>{if(ctx.state!=='running')return;[523,659,784].forEach((hz,i)=>{const tone=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*.085;tone.frequency.value=hz;gain.gain.setValueAtTime(.042,t);gain.gain.exponentialRampToValueAtTime(.001,t+.15);tone.connect(gain);gain.connect(ctx.destination);tone.start(t);tone.stop(t+.16);});}).catch(()=>{});
   }catch{}
  };
  window.addEventListener('dodam:earned',earned);return()=>{window.removeEventListener('dodam:earned',earned);clearTimeout(timer);if(audio)void audio.close().catch(()=>{});};
 },[room?.id,room?.hideLevels,room?.levelSound,room?.students.map(s=>s.id+s.name).join('|')]);
 useEffect(()=>{if(notice)box.current?.showPopover?.();},[notice]);
 return notice?<div ref={box} popover="manual" role="status" className="growth-party"><b>✦ LEVEL UP! ✦</b><div>{notice.rows.map((s,i)=><span key={i}>{s}</span>)}</div></div>:null;
}
