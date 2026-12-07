'use client';
import './reports.css';
import {useMemo,useState} from 'react';
import {getRoster,rosterActions,useRoster} from './store';
import {csvText,parseBreaks,periodStart,statistics,type Period} from './statistics';
const format=(value:number)=>value.toLocaleString('ko-KR',{maximumFractionDigits:1});
const periods:{value:Period;name:string}[]=[{value:'today',name:'오늘'},{value:'week',name:'이번 주'},{value:'month',name:'이번 달'},{value:'all',name:'전체 기간'}];
const date=(at:string)=>new Date(at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
export function Stats(){
 const state=useRoster(),cls=state.classes.find(c=>c.id===state.activeClassId);
 if(!cls)return <p>학급을 먼저 등록하세요.</p>;
 return <Report key={cls.id} cls={cls} events={state.events}/>;
}
type Store=ReturnType<typeof getRoster>;
function Report({cls,events}:{cls:Store['classes'][number];events:Store['events']}){
 const [period,setPeriod]=useState<Period>('all'),[order,setOrder]=useState('number'),[hidden,setHidden]=useState(true),[interval,setIntervalIndex]=useState<number|null>(null);
 const [draft,setDraft]=useState(cls.scoreRanges.join(', ')),[error,setError]=useState('');
 const all=useMemo(()=>events.filter(e=>e.classId===cls.id&&e.changes.length),[events,cls.id]);
 const summary=statistics(cls.students,all,period);
 const edges=[0,...cls.scoreRanges,Infinity];
 const band=(i:number)=>Number.isFinite(edges[i+1])?format(edges[i])+'~'+format(edges[i+1]-1)+'점':format(edges[i])+'점 이상';
 const counts=edges.slice(1).map((upper,i)=>summary.rows.filter(s=>s.points>=edges[i]&&s.points<upper).length);
 const sorted=summary.rows.filter(s=>interval===null||(s.points>=edges[interval]&&s.points<edges[interval+1])).sort((a,b)=>
 order==='points'?b.points-a.points||a.number-b.number:order==='name'?a.name.localeCompare(b.name,'ko')||a.number-b.number:a.number-b.number);
 const history=all.filter(e=>Date.parse(e.at)>=periodStart(period)).slice().sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const names=new Map(cls.students.map(s=>[s.id,s.name]));
 function download(){
  const table:(string|number)[][]=[[cls.name,'현재 점수와 기간별 적립',periods.find(p=>p.value===period)!.name],['번호','이름','현재 포인트','기간 적립']];
  sorted.forEach(s=>table.push([s.number,s.name,s.points,s.earned]));
  table.push([],['일시','활동','이름','변경 전','변경 후','상태']);
  history.forEach(e=>e.changes.forEach(c=>table.push([date(e.at),e.detail,names.get(c.studentId)||'삭제된 학생',c.before,c.after,e.undone?'취소':'적용'])));
  const url=URL.createObjectURL(new Blob([csvText(table)],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.download=cls.name+' 포인트 통계.csv';link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const list=['현재 합계','기간 누적 적립','현재 평균','최고점','최저점'];
 return <section className="rr-stats"><header><div><p>{cls.name} · {cls.students.length}명</p><h1>포인트 통계</h1></div><button onClick={()=>setHidden(!hidden)}>{hidden?'점수·통계 보기':'점수·통계 숨기기'}</button></header>
 {hidden?<div className="rr-mask">학생별 점수와 순위를 숨겼습니다.</div>:<>
 <div className="rr-toolbar"><label>적립 이력 기간 <select value={period} onChange={e=>setPeriod(e.target.value as Period)}>{periods.map(p=><option key={p.value} value={p.value}>{p.name}</option>)}</select></label><button onClick={download}>CSV 저장</button><button onClick={()=>window.print()}>통계 인쇄</button></div>
 <div className="rr-numbers">{[summary.balance,summary.accumulated,summary.average,summary.max,summary.min].map((v,i)=><div key={list[i]}><span>{list[i]}</span><strong>{format(v)}<small> 점</small></strong></div>)}</div>
 <div className="rr-panel"><h2>포인트 구간</h2><div className="rr-toolbar"><button aria-pressed={interval===null} onClick={()=>setIntervalIndex(null)}>전체 {cls.students.length}명</button>{counts.map((count,i)=><button key={edges[i]} aria-pressed={interval===i} onClick={()=>setIntervalIndex(i)}>{band(i)} · {count}명</button>)}</div>
 <details><summary>구간 경계값 설정</summary><form onSubmit={e=>{e.preventDefault();try{const value=parseBreaks(draft);rosterActions.setRanges(cls.id,value);setIntervalIndex(null);setError('');setDraft(value.join(', '))}catch(e){setError((e as Error).message)}}}><label>새 구간이 시작되는 점수 <input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="50, 100, 200"/></label><button>적용</button>{error&&<span role="alert">{error}</span>}</form></details></div>
 <div className="rr-panel"><header><h2>{interval===null?'전체 학생':band(interval)+' 학생'} 포인트</h2><select aria-label="학생 정렬" value={order} onChange={e=>setOrder(e.target.value)}><option value="number">번호순</option><option value="name">이름순</option><option value="points">포인트순</option></select></header>
 <table><thead><tr><th>번호</th><th>이름</th><th>현재 점수</th><th>기간 적립</th></tr></thead><tbody>{sorted.map(s=><tr key={s.id}><td>{s.number}</td><th scope="row">{s.name}</th><td><div className="rr-bar"><i style={{width:(summary.max?s.points/summary.max*100:0)+'%'}}/><b>{format(s.points)}</b></div></td><td>{format(s.earned)}</td></tr>)}</tbody></table>{!sorted.length&&<p>이 구간에 학생이 없습니다.</p>}</div>
 <div className="rr-panel"><h2>포인트 변경 이력</h2>{history.length?<ol>{history.map(e=><li key={e.id}><strong>{e.detail}</strong> <small>{date(e.at)} {e.undone?'· 취소됨':''}</small><p>{e.changes.map(c=>(names.get(c.studentId)||'삭제된 학생')+' '+(c.after>=c.before?'+':'')+(c.after-c.before)+'점').join(' · ')}</p></li>)}</ol>:<p>선택한 기간에 포인트 변경 이력이 없습니다.</p>}</div></>}</section>;
}
