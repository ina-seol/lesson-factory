'use client';
import {memo,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {avatarProvider,avatarStyles,type AvatarConfig,type AvatarStyle} from '../avatars';
import {rosterActions as actions,rosterIssue,useRoster,type Classroom,type Student} from './store';
import {growth} from './growth';
import type {RosterEvent} from './store';
import './roster.css';

type Run=(operation:()=>void,notice?:string)=>boolean;
type Modal='classes'|'register'|'student'|'history'|'backup'|'display'|null;
const nameOrder=(a:Student,b:Student)=>a.number-b.number;
function mapleImage(c:AvatarConfig){
  const p=c.parts, skin=[0,1,2,3,4][p.skin]||0;
  const hairs=[30000,30020,30030,30040,30050,30100,30110,30120,31000,31010,31020,31030,31040,31050,31100,31110];
  const faces=[0,1,2,4,5,6,7,8,9,10,11,12];
  const items=[2000+skin,12000+skin,(p.gender?21000:20000)+faces[p.face],hairs[p.hair]+p.hairColor];
  const accessory=[0,1022000,1022001,1022002,1022003,1022004,1022005,1022006,1012000,1032000,1022007][p.accessory];
  const outfits=[1050000,1050001,1050002,1050003,1050004,1051000,1051001,1051002];
  items.push(outfits[p.outfit%outfits.length],1072001);
  if(accessory)items.push(accessory);
  const equipment=items.map(itemId=>JSON.stringify({itemId,region:'GMS',version:'83'})).join(',');
  return 'https://maplestory.io/api/character/'+encodeURIComponent(equipment)+'/stand1/0';
}
function Portrait({value}:{value:AvatarConfig}){
  const src=useMemo(()=>avatarProvider.render(value),[value]);
  const remote=value.style==='maple'?mapleImage(value):'';
  const [failed,setFailed]=useState('');
  if(remote&&remote!==failed)return <span className="rr-portrait rr-maple-crop"><img loading="lazy" src={remote} referrerPolicy="no-referrer" draggable={false} alt="" onError={()=>setFailed(remote)}/></span>;
  return <img className="rr-portrait" src={src} draggable={false} alt=""/>;
}
const StudentCard=memo(function StudentCard({student,chosen,rank,room,manage,amount,toggle,award,edit}:{student:Student;chosen:boolean;rank:number;room:Pick<Classroom,'hidePoints'|'hideRanks'|'hideLevels'>;manage:boolean;amount:number;toggle:()=>void;award:(n:number)=>void;edit:()=>void}){
  const [zoom,setZoom]=useState(false);
  useEffect(()=>{if(zoom){const t=window.setTimeout(()=>setZoom(false),5000);return()=>window.clearTimeout(t);}},[zoom]);
  const g=growth(student.points);
  const [float,setFloat]=useState<{id:string;n:number}|null>(null);
  useEffect(()=>{
   if(room.hidePoints)return;
   let timer:ReturnType<typeof setTimeout>;
   const earned=(raw:Event)=>{const e=(raw as CustomEvent<RosterEvent>).detail,c=e.changes.find(x=>x.studentId===student.id);if(c){setFloat({id:e.id,n:c.after-c.before});clearTimeout(timer);timer=setTimeout(()=>setFloat(null),850);}};
   window.addEventListener('dodam:earned',earned);return()=>{clearTimeout(timer);window.removeEventListener('dodam:earned',earned)};
  },[student.id,room.hidePoints]);
  const [pulse,setPulse]=useState('');
  const last=useRef(student.points);
  useEffect(()=>{
    if(last.current===student.points)return;
    const delta=student.points-last.current;last.current=student.points;
    setPulse(delta>0?'gain':'loss');
    const timer=window.setTimeout(()=>setPulse(''),420);
    return ()=>window.clearTimeout(timer);
  },[student.points]);
  return <article style={room.hideLevels?undefined:{'--level-color':g.color} as React.CSSProperties} className={'rr-student '+pulse+(chosen?' selected':'')}>
    {float&&!room.hidePoints&&<b key={float.id} className="growth-float">+{float.n} P</b>}<div className="rr-select">
      <span className="rr-cardtop"><span>{student.number}번</span>{!room.hideLevels&&<small className="growth-badge">Lv.{g.level} {g.title}</small>}<span className="rr-indicators">{student.locked?'🔒 ':''}<i>{chosen?'✓':''}</i></span></span>
      <button className="rr-face-hit" aria-label={student.name+' 캐릭터 크게 보기'} onClick={()=>setZoom(true)}><Portrait value={student.avatar}/></button><button className="rr-name rr-select-name" aria-label={student.name+' 선택'} aria-pressed={chosen} onClick={toggle}>{student.name}</button>
      {(!room.hidePoints||!room.hideRanks)&&<span className="rr-indicators">{!room.hidePoints&&<b>{student.points} P</b>}{!room.hideRanks&&<span>{rank}위</span>}</span>}
      {!room.hideLevels&&<div className="growth-line"><span><i style={{width:(100*g.progress)+'%'}}/></span><small>{g.remaining?(room.hidePoints?'다음 레벨':g.remaining+' P 남음'):'MAX LEVEL'}</small></div>}
    </div>
    {zoom&&<Dialog label={student.name+' · 캐릭터'} close={()=>setZoom(false)}><div className="rr-face-large" onClick={()=>setZoom(false)}><Portrait value={student.avatar}/></div></Dialog>}
    <div className="rr-cardbar"><button aria-label={student.name+' 10점 차감'} onClick={()=>award(-10)}>−10</button>{manage&&<button aria-label={student.name+' 학생 편집'} onClick={edit}>편집</button>}<button aria-label={student.name+' '+amount+'점 지급'} onClick={()=>award(amount)}>+{amount}</button></div>
  </article>;
});
function Dialog({label,close,children}:{label:string;close:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current;el?.showModal();return()=>el?.close();},[]);
  return <dialog className="rr-dialog" ref={ref} aria-label={label} onCancel={close}><header><h2>{label}</h2><button onClick={close} aria-label="닫기">닫기</button></header>{children}</dialog>;
}
function ClassSettings({room,run,swap}:{room:Classroom;run:Run;swap:()=>void}){
  const [name,setName]=useState(room.name),[newName,setNewName]=useState('');
  return <><label>학급 이름<input maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
    <button onClick={()=>run(()=>actions.renameClass(room.id,name),'학급 이름을 바꿨어요.')}>학급 이름 저장</button>
    <hr/><label>새 학급 이름<input maxLength={80} value={newName} onChange={e=>setNewName(e.target.value)}/></label>
    <button onClick={()=>{if(run(()=>actions.addClass(newName),'새 학급을 만들었어요.'))swap();}}>새 학급 만들기</button>
    <hr/><button className="rr-danger" onClick={()=>{if(window.confirm(room.name+'의 명단, 포인트와 기록을 모두 삭제할까요?')&&run(()=>actions.deleteClass(room.id),'학급을 삭제했어요.'))swap();}}>현재 학급 삭제</button></>;
}
function Registration({room,run}:{room:Classroom;run:Run}){
  const next=room.students.reduce((n,s)=>Math.max(n,s.number),0)+1;
  const [number,setNumber]=useState(String(next)),[name,setName]=useState(''),[names,setNames]=useState('');
  useEffect(()=>{setNumber(String(next));},[next]);
  return <><form className="rr-formrow" onSubmit={e=>{e.preventDefault();if(run(()=>actions.add(room.id,name,Number(number)),'학생을 등록했어요.'))setName('');}}>
    <label>번호<input type="number" required min="1" value={number} onChange={e=>setNumber(e.target.value)}/></label>
    <label>이름<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><button>한 명 등록</button></form>
    <hr/><label>학생 명단<textarea rows={6} placeholder="한 줄에 이름 한 명씩 입력하세요." value={names} onChange={e=>setNames(e.target.value)}/></label>
    <p>{next}번부터 입력한 순서대로 번호를 붙입니다.</p>
    <div className="rr-row"><button onClick={()=>{if(run(()=>actions.bulk(room.id,names.split(/\r?\n/)),'명단을 등록했어요.'))setNames('');}}>명단 일괄 등록</button>
    {room.students.length===0&&<button onClick={()=>run(()=>actions.bulk(room.id,Array.from({length:24},(_,i)=>(i+1)+'번 학생')),'24명을 번호로 등록했어요.')}>이름 없이 24명 등록</button>}</div></>;
}
function StudentSettings({s,c,run,close}:{s:Student;c:Classroom;run:Run;close:()=>void}){
  const [name,setName]=useState(s.name),[number,setNumber]=useState(String(s.number));
  return <><div className="rr-profile"><Portrait value={s.avatar}/><div><strong>{s.name}</strong><p>{s.number}번 · {s.points} P</p></div></div>
    <div className="rr-formrow"><label>번호<input type="number" min={1} value={number} onChange={e=>setNumber(e.target.value)}/></label>
    <label>이름<input maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
    <button onClick={()=>run(()=>actions.edit(c.id,s.id,name,Number(number)),'학생 정보를 저장했어요.')}>저장</button></div>
    <h3>캐릭터 꾸미기</h3><div className="rr-row"><button onClick={()=>run(()=>actions.lock(c.id,s.id))}>{s.locked?'캐릭터 잠금 해제':'캐릭터 잠금'}</button>
    <button disabled={s.locked} onClick={()=>run(()=>actions.randomize(c.id,[s.id]))}>무작위 변경</button>
    <button disabled={s.locked||!s.previousAvatar} onClick={()=>run(()=>actions.previous(c.id,s.id))}>이전 모습 복구</button></div>
    <div className="rr-parts">{avatarProvider.getOptions(s.avatar.style).map(option=><div key={option.key}>
      <label>{option.label}<select disabled={s.locked||s.locks.includes(option.key)} value={s.avatar.parts[option.key]} onChange={e=>run(()=>actions.customize(c.id,s.id,option.key,Number(e.target.value)))}>{option.choices.map((choice,i)=><option value={i} key={i}>{choice}</option>)}</select></label>
      <label className="rr-check"><input type="checkbox" disabled={s.locked} checked={s.locks.includes(option.key)} onChange={()=>run(()=>actions.lockSlot(c.id,s.id,option.key))}/>고정</label></div>)}</div>
    <hr/><button className="rr-danger" onClick={()=>{if(window.confirm(s.name+' 학생을 명단에서 삭제할까요?')&&run(()=>actions.remove(c.id,s.id),'학생을 삭제했어요.'))close();}}>학생 삭제</button></>;
}
export function Roster(){
  const state=useRoster(),room=state.classes.find(r=>r.id===state.activeClassId)!;
  return <ClassView key={room.id} room={room}/>;
}
function ClassView({room}:{room:Classroom}){
  const state=useRoster(),[mode,setMode]=useState<'manage'|'board'>('manage');
  const [selected,setSelected]=useState<string[]>([]),[modal,setModal]=useState<Modal>(null),[editing,setEditing]=useState('');
  const [amount,setAmount]=useState(10);
  const [delta,setDelta]=useState('20'),[message,setMessage]=useState(''),[error,setError]=useState('');
  const [page,setPage]=useState(0),[fullscreen,setFullscreen]=useState(false);
  const root=useRef<HTMLElement>(null),upload=useRef<HTMLInputElement>(null);
  const manage=mode==='manage',sorted=useMemo(()=>[...room.students].sort(nameOrder),[room.students]);
  const ids=sorted.map(s=>s.id),chosen=selected.filter(id=>ids.includes(id)),set=new Set(chosen);
  const ranked=useMemo(()=>{const list=[...sorted].sort((a,b)=>b.points-a.points);const map=new Map<string,number>();let rank=1;
    list.forEach((s,i)=>{if(i&&s.points!==list[i-1].points)rank=i+1;map.set(s.id,rank);});return map;},[sorted]);
  const pages=Math.max(1,Math.ceil(sorted.length/24)),current=Math.min(page,pages-1);
  const visible=manage?sorted:sorted.slice(current*24,current*24+24);
  const grid=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=grid.current;
    if(manage||!el)return;
    function fit(){
      if(!el)return;
      const outer=document.fullscreenElement===root.current?root.current?.scrollTop||0:window.scrollY;
      const top=el.getBoundingClientRect().top+outer;
      const gap=parseFloat(getComputedStyle(el).rowGap)||0;
      el.style.setProperty('--rr-row-height',Math.floor((window.innerHeight-top-gap*3-12)/4)+'px');
    }
    fit();
    const resize=new ResizeObserver(fit);
    root.current?.querySelectorAll('.rr-toolbar,.rr-bulk').forEach(bar=>resize.observe(bar));
    window.addEventListener('resize',fit);
    return ()=>{resize.disconnect();window.removeEventListener('resize',fit);};
  },[manage,fullscreen,visible.length]);
  const events=state.events.filter(e=>e.classId===room.id).reverse();
  const student=room.students.find(s=>s.id===editing);
  const close=()=>{setModal(null);setError('');};
  const run:Run=(operation,notice='')=>{try{operation();setError('');setMessage(notice);return true;}catch(e){setError(e instanceof Error?e.message:'변경을 저장하지 못했습니다.');return false;}};
  const award=(who:string[],n:number)=>run(()=>actions.award(room.id,who,n,(n>0?'포인트 지급':'포인트 차감')),(room.hidePoints?'포인트를 반영했어요.':who.length+'명에게 포인트를 반영했어요.'));
  const toggle=(id:string)=>setSelected(old=>old.includes(id)?old.filter(s=>s!==id):[...old,id]);
  useEffect(()=>{const changed=()=>setFullscreen(document.fullscreenElement===root.current);document.addEventListener('fullscreenchange',changed);return()=>document.removeEventListener('fullscreenchange',changed);},[]);
  useEffect(()=>{if(!message)return;const t=window.setTimeout(()=>setMessage(''),2100);return()=>window.clearTimeout(t);},[message]);
  const dialogTitle=modal?({classes:'학급 설정',register:'학생 등록',student:'학생 편집',history:'포인트 기록',backup:'학급 백업',display:'보드 표시 설정'}[modal]):'';
  return <section ref={root} className={'rr-workspace '+(manage?'rr-manage':'rr-board')}>
    <header className="rr-toolbar"><div className="rr-room"><select aria-label="현재 학급" value={room.id} onChange={e=>run(()=>actions.setActive(e.target.value))}>{state.classes.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select><span>{sorted.length}명</span></div>
    <nav aria-label="학급 화면"><button aria-pressed={manage} onClick={()=>setMode('manage')}>관리 모드</button><button aria-pressed={!manage} onClick={()=>setMode('board')}>보드 모드</button></nav>
    <div className="rr-row rr-tools"><button onClick={()=>setModal('display')}>표시 설정</button>
    <button onClick={async()=>{try{if(document.fullscreenElement===root.current)await document.exitFullscreen();else await root.current?.requestFullscreen();}catch{setError('이 환경에서 전체 화면을 열 수 없습니다.');}}}>{fullscreen?'전체 화면 종료':'전체 화면'}</button></div></header>
    {manage&&<div className="rr-settings rr-row"><button onClick={()=>setModal('register')}>학생 등록</button><button onClick={()=>setModal('classes')}>학급 설정</button>
      <button onClick={()=>setModal('history')}>포인트 기록</button><button onClick={()=>setModal('backup')}>백업 · 복원</button>
      <label>학급 캐릭터 스타일 <select value={room.style} onChange={e=>run(()=>actions.changeStyle(room.id,e.target.value as AvatarStyle),'잠금이 풀린 캐릭터의 스타일을 바꿨어요.')}>{avatarStyles.map(s=><option value={s.id} key={s.id}>{s.label}</option>)}</select></label>
      <button disabled={!sorted.some(s=>!s.locked)} onClick={()=>run(()=>actions.randomize(room.id,ids),'학급 캐릭터를 바꿨어요.')}>학급 전체 무작위</button></div>}
    <div className="rr-bulk rr-row"><label>지급 점수 <select value={amount} onChange={e=>setAmount(Number(e.target.value))}>{[10,20,50].map(n=><option key={n} value={n}>{n}점</option>)}</select></label><b>{chosen.length}명 선택</b><button disabled={!ids.length} onClick={()=>setSelected(ids)}>전체 선택</button><button disabled={!chosen.length} onClick={()=>setSelected([])}>선택 해제</button>
      <span className="rr-divider"/><button className="rr-score" disabled={!chosen.length} onClick={()=>award(chosen,amount)}>+{amount}</button><button className="rr-score" disabled={!chosen.length} onClick={()=>award(chosen,-10)}>−10</button>
      {manage&&<><input aria-label="직접 지정 포인트" type="number" step="10" value={delta} onChange={e=>setDelta(e.target.value)}/><button disabled={!chosen.length} onClick={()=>award(chosen,Number(delta))}>점수 적용</button>
      <button disabled={!chosen.some(id=>sorted.some(s=>s.id===id&&!s.locked))} onClick={()=>run(()=>actions.randomize(room.id,chosen),'선택한 캐릭터를 바꿨어요.')}>선택 무작위</button></>}
      <button disabled={!events.some(e=>!e.undone)} onClick={()=>run(()=>actions.undo(room.id),'마지막 포인트 변경을 취소했어요.')}>실행 취소</button>
      {!manage&&pages>1&&<span className="rr-row"><button disabled={!current} onClick={()=>setPage(current-1)}>이전</button>{current+1}/{pages}<button disabled={current>=pages-1} onClick={()=>setPage(current+1)}>다음</button></span>}</div>
    {(rosterIssue()||error)&&!modal&&<p className="rr-error" role="alert">{error||rosterIssue()}</p>}
    {message&&!modal&&<div className="rr-toast" role="status">{message}</div>}
    {visible.length?<div className="rr-grid" ref={grid}>{visible.map(s=><StudentCard key={s.id} student={s} room={room} chosen={set.has(s.id)} rank={ranked.get(s.id)!} manage={manage}
      amount={amount} toggle={()=>toggle(s.id)} award={n=>award([s.id],n)} edit={()=>{setEditing(s.id);setModal('student');}}/>)}</div>:
      <div className="rr-empty"><h2>학생 명단을 등록하세요</h2><p>이름을 한 줄에 하나씩 붙여넣으면 번호와 캐릭터를 함께 배정합니다.</p><button onClick={()=>{setMode('manage');setModal('register');}}>학생 등록</button></div>}
    {modal&&<Dialog label={dialogTitle} close={close}>
      {error&&<p role="alert" className="rr-error">{error}</p>}{message&&<p role="status">{message}</p>}
      {modal==='classes'&&<ClassSettings room={room} run={run} swap={close}/>}
      {modal==='register'&&<Registration room={room} run={run}/>}
      {modal==='student'&&student&&<StudentSettings s={student} c={room} run={run} close={close}/>}
      {modal==='display'&&<><label className="rr-check"><input type="checkbox" checked={room.hidePoints} onChange={()=>run(()=>actions.privacy(room.id,{hidePoints:!room.hidePoints}))}/>학생 카드에서 점수 숨기기</label>
      <label className="rr-check"><input type="checkbox" checked={room.hideRanks} onChange={()=>run(()=>actions.privacy(room.id,{hideRanks:!room.hideRanks}))}/>학생 카드에서 순위 숨기기</label><label className="rr-check"><input type="checkbox" checked={!!room.hideLevels} onChange={()=>run(()=>actions.privacy(room.id,{hideLevels:!room.hideLevels}))}/>레벨·칭호 숨기기</label><label className="rr-check"><input type="checkbox" checked={!!room.levelSound} onChange={()=>run(()=>actions.privacy(room.id,{levelSound:!room.levelSound}))}/>레벨업 효과음</label></>}
      {modal==='history'&&<><div className="rr-row"><button disabled={!events.some(e=>!e.undone)} onClick={()=>run(()=>actions.undo(room.id),'마지막 변경을 취소했어요.')}>마지막 변경 취소</button>
      <button className="rr-danger" disabled={!room.students.some(s=>s.points>0)} onClick={()=>{if(window.confirm(room.name+' 학생 전체의 포인트를 0으로 초기화할까요?'))run(()=>actions.reset(room.id),'학급 포인트를 초기화했어요.');}}>학급 전체 점수 초기화</button></div>
      {!events.length?<p>아직 포인트 기록이 없습니다.</p>:<ol className="rr-history">{events.map(e=><li key={e.id}><strong>{e.detail}{e.undone?' · 취소됨':''}</strong><small>{new Date(e.at).toLocaleString('ko-KR')}</small>
      <p>{e.changes.map(v=>(room.students.find(s=>s.id===v.studentId)?.name||'삭제된 학생')+' '+v.before+' → '+v.after+' P').join(' · ')}</p></li>)}</ol>}</>}
      {modal==='backup'&&<><p>모든 학급의 명단, 캐릭터, 포인트와 기록을 이 기기에 JSON 파일로 저장합니다. 복원하면 현재 학급 자료 전체를 교체합니다.</p>
      <div className="rr-row"><button onClick={()=>run(()=>{const url=URL.createObjectURL(new Blob([actions.exportBackup()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='도담-학급-'+new Date().toISOString().slice(0,10)+'.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),2000);},'학급 백업을 내려받았어요.')}>백업 다운로드</button>
      <button onClick={()=>upload.current?.click()}>백업 불러오기</button><input type="file" ref={upload} hidden accept=".json,application/json" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;
      try{const raw=await f.text();if(window.confirm('모든 학급 자료를 이 파일로 복원할까요?')){if(run(()=>actions.restoreBackup(raw),'백업을 복원했어요.')){setSelected([]);setPage(0);}}}catch{setError('선택한 파일을 읽지 못했습니다.');}}}/></div></>}
    </Dialog>}</section>;
}
