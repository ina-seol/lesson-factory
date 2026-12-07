'use client';
import {useRef,useState} from 'react';
import type {Lesson} from '../model/schema';
import {lookup} from '../materials/lexicon';
import {writingEntries} from '../materials/HandwritingWorksheet';
import './puzzles.js';
import './board-tools.js';
import './print-tools.js';
import {Icon} from '../components/ui';

function classroomData(lesson:Lesson){
 const b=lesson.blueprint;
 const words:{en:string;ko:string;emoji?:string;image?:string}[]=writingEntries(lesson,'words').map(w=>({en:w.english,ko:w.meaning,emoji:lookup(w.english)?.emoji,image:lesson.flashcards?.data.cards.find(c=>c.front===w.english)?.image}));
 const expressions=writingEntries(lesson,'expressions').map(w=>({en:w.english,ko:w.meaning}));
 const cards=lesson.flashcards?.data.cards.map(c=>({en:c.front,ko:c.back,emoji:c.emoji,image:c.image}))||words;
 const game=lesson.game?.data;
 const pairs=game?.gameType==='matching'?game.pairs.map(p=>({en:p.left,ko:p.right})):words;
 const source=lesson.wordquiz?.data;
 let quiz=source?.format==='choice'?source.questions.map(q=>({question:q.prompt,choices:q.choices,answer:q.choices.indexOf(q.answer)})):game?.gameType==='quiz-show'?game.questions.map(q=>({question:q.question,choices:q.choices,answer:q.answerIndex})):[];
 if(!quiz.length){
  const meanings=[...new Set(words.map(w=>w.ko).filter(Boolean))];
  if(meanings.length>=4)quiz=words.filter(w=>w.ko).map((w,i)=>{
   const choices=meanings.filter(m=>m!==w.ko).slice(0,3);
   choices.splice(i%4,0,w.ko);
   return {question:'“'+w.en+'”의 뜻은 무엇인가요?',choices,answer:i%4};
  });
 }
 return {title:b.meta.lessonTitle,grade:b.meta.grade,words,expressions,cards,pairs,quiz,grammar:lesson.portfolio?.grammar||'',examples:lesson.portfolio?.examples||[]};
}
type PuzzleKind='crossword'|'search'|'scramble';
type BoardKind='game'|'quiz'|'flash'|PuzzleKind;
type PaperKind='portfolio'|'game'|PuzzleKind;
declare global { interface Window {
 openBoard:(kind:BoardKind,lesson:ReturnType<typeof classroomData>)=>void;
 renderPrint:(kind:PaperKind,lesson:ReturnType<typeof classroomData>)=>string;
}}
export function Kit({lesson,save,compact=false,section}:{lesson:Lesson;save?:(lesson:Lesson)=>void;compact?:boolean;section?:string}){
 const data=classroomData(lesson),[paper,setPaper]=useState(''),frame=useRef<HTMLIFrameElement>(null);
 function board(kind:BoardKind){window.openBoard(kind,{...data,words:kind==='flash'?data.cards:kind==='game'?data.pairs:data.words});}
 function print(kind:PaperKind){setPaper('<!doctype html><html lang="ko"><meta charset="utf-8"><title>수업 자료 인쇄</title><body>'+window.renderPrint(kind,{...data,words:kind==='game'?data.pairs:data.words})+'</body></html>');}
 return <section className={'dd-kit '+((compact?'compact ':'')+(section?'dd-only-'+section:''))} aria-label="단원 수업 도구">
 <div className="dd-actions">
 <button onClick={()=>print('portfolio')}><i>▤</i><span>단원 포트폴리오<small>4선 따라쓰기 · A4 2인분</small></span></button>
 <button onClick={()=>board('flash')}><i>Aa</i><span>단어 깜빡이<small>전자칠판 · 4단계 연습</small></span></button>
 <div className="dd-game"><button onClick={()=>board('game')}><i>✥</i><span>단어 짝 맞추기<small>전자칠판 게임</small></span></button><button className="dd-printgame" onClick={()=>print('game')}>오리기 카드 인쇄</button></div>
 <button onClick={()=>board('quiz')}><i>?</i><span>4지선다 퀴즈<small>전자칠판 · 정답 확인</small></span></button>
 {([{kind:'crossword',name:'크로스워드',hint:'힌트로 가로세로 낱말 채우기',icon:'▦'},{kind:'scramble',name:'스펠링 스크램블',hint:'섞인 철자로 단어 완성',icon:'ab'},{kind:'search',name:'숨은 단어 찾기',hint:'격자에서 영어 단어 찾기',icon:'⌕'}] as const).map(p=><div key={p.kind} className="dd-game"><button onClick={()=>board(p.kind)}><i>{p.icon}</i><span>{p.name}<small>{p.hint}</small></span></button><button className="dd-printgame" onClick={()=>print(p.kind)}>활동지 인쇄</button></div>)}</div>
 {save&&!section&&<details className="dd-edit"><summary>단어 뜻 · 표현 뜻 · 문법 편집</summary>{[...data.words,...data.expressions].map((v,i)=><label key={i}>{v.en}<input maxLength={120} value={v.ko} onChange={e=>save({...lesson,handwriting:{includeExpressions:lesson.handwriting?.includeExpressions??true,meanings:{...lesson.handwriting?.meanings,[v.en]:e.target.value}}})}/></label>)}<label>문법 설명<textarea value={data.grammar} maxLength={2000} onChange={e=>save({...lesson,portfolio:{grammar:e.target.value,examples:data.examples}})}/></label><label>예문 (한 줄에 하나)<textarea value={data.examples.join('\n')} maxLength={2000} onChange={e=>save({...lesson,portfolio:{grammar:data.grammar,examples:e.target.value.split('\n')}})}/></label></details>}
 {paper&&<div className="dd-preview" role="dialog" aria-modal="true" aria-label="인쇄 미리보기" onKeyDown={e=>{if(e.key==='Escape')setPaper('');}}><header><b>인쇄 미리보기</b><button autoFocus onClick={()=>frame.current?.contentWindow?.print()}><Icon name="page"/>인쇄 / PDF 저장</button><button onClick={()=>setPaper('')}>닫기</button></header><iframe title="인쇄할 학습 자료" ref={frame} srcDoc={paper}/></div>}
 </section>;
}
