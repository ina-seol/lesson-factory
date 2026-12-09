import {useSyncExternalStore} from 'react';
import {z} from 'zod';
import {createId} from '../model/id';
import {avatarProvider, type AvatarConfig, type AvatarSlot, type AvatarStyle} from '../avatars';

const slots = z.enum(['skin','hair','hairColor','face','outfit','headwear','accessory','background','gender']);
const styles = z.enum(['rpg','pixel','adventurer','maple']);
const avatar = z.unknown().transform((value,ctx):AvatarConfig => {
  const restored=avatarProvider.restore(value);
  if (!restored) {ctx.addIssue({code:'custom',message:'캐릭터 데이터가 올바르지 않습니다.'});return z.NEVER;}
  return restored;
});
const id=z.string().min(1).max(160);
const integer=z.number().int().safe().nonnegative();
const score=integer.multipleOf(10);
const studentSchema=z.object({
  id,name:z.string().trim().min(1).max(80),number:integer.positive(),points:score,
  avatar,previousAvatar:avatar.nullable(),locked:z.boolean(),locks:z.array(slots)
});
const classSchema=z.object({
  id,name:z.string().trim().min(1).max(80),students:z.array(studentSchema),
  style:styles,scoreRanges:z.array(integer),hidePoints:z.boolean(),hideRanks:z.boolean(),hideLevels:z.boolean().optional(),levelSound:z.boolean().optional()
});
const eventSchema=z.object({
  id,classId:id,at:z.string().datetime(),type:z.enum(['award','reset']),detail:z.string().max(300),
  changes:z.array(z.object({studentId:id,before:score,after:score})),undone:z.boolean()
});
const schema=z.object({version:z.literal(1),activeClassId:id,classes:z.array(classSchema).min(1),events:z.array(eventSchema)});
export type Student=z.output<typeof studentSchema>;
export type Classroom=z.output<typeof classSchema>;
export type RosterEvent=z.output<typeof eventSchema>;
export type RosterState=z.output<typeof schema>;
export const ROSTER_KEY='dodam.classroom.roster.v1';
const previousKey=ROSTER_KEY+'.previous';

function makeClass(name:string, classroomId=createId()):Classroom {
  return {id:classroomId,name,students:[],style:'rpg',scoreRanges:[30,60,100],hidePoints:false,hideRanks:true};
}
const initial:RosterState={version:1,activeClassId:'first-class',classes:[makeClass('우리 반','first-class')],events:[]};
let snapshot=initial;
let cached:string|null|undefined;
let loadFailure='';
let recovered=false;
const listeners=new Set<()=>void>();
const emit=()=>listeners.forEach(listener=>listener());

function validateRanges(breaks:number[]) {
  if(!breaks.every((n,i)=>Number.isSafeInteger(n)&&n>0&&(i===0||n>breaks[i-1])))
    throw new Error('점수 구간을 작은 수부터 중복 없이 입력해 주세요.');
}
function parse(raw:string):RosterState {
  let parsed:RosterState;
  try {parsed=schema.parse(JSON.parse(raw));}
  catch {throw new Error('학급 백업 형식이나 캐릭터 정보를 확인해 주세요.');}
  const ids=new Set<string>();
  const unique=(key:string)=>{if(ids.has(key))throw new Error('백업에 중복된 식별자가 있습니다.');ids.add(key);};
  for(const room of parsed.classes){
    unique(room.id);validateRanges(room.scoreRanges);
    const nums=new Set<number>();
    for(const s of room.students){unique(s.id);if(nums.has(s.number))throw new Error('한 반에 같은 번호가 두 개 있습니다.');nums.add(s.number);}
  }
  if(!parsed.classes.some(c=>c.id===parsed.activeClassId))throw new Error('현재 학급 정보가 올바르지 않습니다.');
  for(const event of parsed.events){unique(event.id);if(!parsed.classes.some(c=>c.id===event.classId))throw new Error('기록의 학급을 찾을 수 없습니다.');}
  return parsed;
}
function refresh(){
  if(typeof window==='undefined') return;
  try {
    const raw=window.localStorage.getItem(ROSTER_KEY);
    if(cached===raw&&(!loadFailure||recovered))return;
    try{
      snapshot=raw===null?initial:parse(raw);cached=raw;loadFailure='';recovered=false;
    }catch{
      const previous=window.localStorage.getItem(previousKey);
      if(previous===null)throw new Error();
      snapshot=parse(previous);cached=raw;recovered=true;
      loadFailure='저장 데이터에 문제가 있어 이전 학급 저장본을 불러왔습니다.';
    }
  } catch {recovered=false;loadFailure='저장된 학급을 읽지 못했습니다. 학급 백업을 불러오거나 브라우저 저장 접근을 확인해 주세요.';}
}
function subscribe(listener:()=>void){
  listeners.add(listener);
  return ()=>{listeners.delete(listener);};
}
if(typeof window!=='undefined')window.addEventListener('storage',event=>{
  if(event.key===ROSTER_KEY||event.key===null){refresh();emit();}
});
export function getRoster():RosterState{refresh();return snapshot;}
export function useRoster(){return useSyncExternalStore(subscribe,getRoster,()=>initial);}
export function rosterIssue(){return loadFailure;}
function commit(next:RosterState,restoring=false){
  const raw=JSON.stringify(next);
  const storage=window.localStorage;
  let previous:string|null;
  try{previous=storage.getItem(ROSTER_KEY);}
  catch{throw new Error('브라우저에서 학급 저장소에 접근할 수 없습니다.');}
  if(!restoring&&previous!==cached){
    refresh();emit();throw new Error('다른 창의 학급 변경을 불러왔습니다. 다시 시도해 주세요.');
  }
  try{
    if(previous&&previous===cached&&!recovered&&!loadFailure)storage.setItem(previousKey,previous);
    storage.setItem(ROSTER_KEY,raw);
  }catch{throw new Error('학급 정보를 저장하지 못했습니다. 브라우저 저장 공간과 권한을 확인해 주세요.');}
  snapshot=next;cached=raw;loadFailure='';recovered=false;emit();
}
function latest(){
  const data=getRoster();
  if(loadFailure&&!recovered)throw new Error(loadFailure);
  return data;
}
function modify(classId:string,fn:(room:Classroom,data:RosterState)=>RosterState|undefined){
  const data=latest(),room=data.classes.find(c=>c.id===classId);
  if(!room)throw new Error('학급을 찾을 수 없습니다.');
  const next=fn(room,data);if(next)commit(next);return next;
}
function replace(data:RosterState,room:Classroom):RosterState{
  return {...data,classes:data.classes.map(c=>c.id===room.id?room:c)};
}
function cleanName(name:string){
  if(!name.trim()||name.trim().length>80)throw new Error('이름은 1~80글자로 입력해 주세요.');
  return name.trim();
}
function safeNumber(number:number){
  if(!Number.isSafeInteger(number)||number<1)throw new Error('번호는 1 이상의 정수로 입력해 주세요.');
}
function updateStudent(classId:string,studentId:string,fn:(s:Student,c:Classroom)=>Student){
  modify(classId,(c,data)=>{
    if(!c.students.some(s=>s.id===studentId))throw new Error('학생을 찾을 수 없습니다.');
    return replace(data,{...c,students:c.students.map(s=>s.id===studentId?fn(s,c):s)});
  });
}
function recordPoints(c:Classroom,data:RosterState,ids:Set<string>,delta:number|null,detail:string){
  const changes:RosterEvent['changes']=[];
  const students=c.students.map(s=>{
    if(!ids.has(s.id))return s;
    const after=delta===null?0:Math.max(0,s.points+delta);
    if(!Number.isSafeInteger(after))throw new Error('점수가 저장할 수 있는 범위를 넘었습니다.');
    if(after===s.points)return s;
    changes.push({studentId:s.id,before:s.points,after});return {...s,points:after};
  });
  if(!changes.length)return;
  const event:RosterEvent={id:createId(),classId:c.id,at:new Date().toISOString(),type:delta===null?'reset':'award',detail:detail.slice(0,300),changes,undone:false};
  return {...replace(data,{...c,students}),events:[...data.events,event]};
}
function insert(c:Classroom,data:RosterState,people:{name:string;number:number}[]){
  const exclude=c.students.map(s=>s.avatar),nums=new Set(c.students.map(s=>s.number));
  const added=people.map(p=>{
    safeNumber(p.number);
    if(nums.has(p.number))throw new Error('같은 반에 이미 있는 번호입니다.');
    nums.add(p.number);
    const name=cleanName(p.name),avatar=avatarProvider.randomize(c.style,{exclude});
    exclude.push(avatar);
    return {id:createId(),name,number:p.number,points:0,avatar,previousAvatar:null,locked:false,locks:[]};
  });
  return replace(data,{...c,students:[...c.students,...added]});
}
export const rosterActions={
  setActive(classId:string){modify(classId,(_,data)=>data.activeClassId===classId?undefined:{...data,activeClassId:classId});},
  addClass(name:string){const data=latest(),room=makeClass(cleanName(name));commit({...data,classes:[...data.classes,room],activeClassId:room.id});},
  renameClass(classId:string,name:string){modify(classId,(c,d)=>replace(d,{...c,name:cleanName(name)}));},
  deleteClass(classId:string){modify(classId,(_,d)=>{
    const classes=d.classes.filter(c=>c.id!==classId);
    if(!classes.length)classes.push(makeClass('우리 반'));
    return {...d,classes,activeClassId:d.activeClassId===classId?classes[0].id:d.activeClassId,events:d.events.filter(e=>e.classId!==classId)};
  });},
  add(classId:string,name:string,number:number){modify(classId,(c,d)=>insert(c,d,[{name,number}]));},
  bulk(classId:string,names:string[]){modify(classId,(c,d)=>{
    const start=c.students.reduce((n,s)=>Math.max(n,s.number),0)+1;
    const people=names.map(s=>s.trim()).filter(Boolean).map((name,i)=>({name,number:start+i}));
    if(!people.length)throw new Error('등록할 이름을 한 줄에 하나씩 입력해 주세요.');
    return insert(c,d,people);
  });},
  edit(classId:string,studentId:string,name:string,number:number){updateStudent(classId,studentId,(s,c)=>{
    safeNumber(number);
    if(c.students.some(other=>other.id!==s.id&&other.number===number))throw new Error('같은 반에 이미 있는 번호입니다.');
    return {...s,name:cleanName(name),number};
  });},
  remove(classId:string,studentId:string){modify(classId,(c,d)=>replace(d,{...c,students:c.students.filter(s=>s.id!==studentId)}));},
  award(classId:string,studentIds:string[],delta:number,detail='포인트 변경'){
    if(!Number.isSafeInteger(delta)||!delta||delta%10)throw new Error('0을 제외한 10의 배수를 입력해 주세요.');
    const next=modify(classId,(c,d)=>recordPoints(c,d,new Set(studentIds),delta,detail));
    if(next&&delta>0&&typeof window!=='undefined'&&window.dispatchEvent)window.dispatchEvent(new CustomEvent('dodam:earned',{detail:next.events[next.events.length-1]}));
  },
  reset(classId:string){modify(classId,(c,d)=>recordPoints(c,d,new Set(c.students.map(s=>s.id)),null,'학급 전체 포인트 초기화'));},
  undo(classId:string){modify(classId,(c,d)=>{
    const last=[...d.events].reverse().find(e=>e.classId===classId&&!e.undone);
    if(!last)throw new Error('취소할 포인트 기록이 없습니다.');
    const before=new Map(last.changes.map(v=>[v.studentId,v.before]));
    return {...replace(d,{...c,students:c.students.map(s=>before.has(s.id)?{...s,points:before.get(s.id)!}:s)}),events:d.events.map(e=>e.id===last.id?{...e,undone:true}:e)};
  });},
  setRanges(classId:string,breaks:number[]){validateRanges(breaks);modify(classId,(c,d)=>replace(d,{...c,scoreRanges:[...breaks]}));},
  privacy(classId:string,opts:Partial<Pick<Classroom,'hidePoints'|'hideRanks'|'hideLevels'|'levelSound'>>){modify(classId,(c,d)=>replace(d,{...c,...opts}));},
  lock(classId:string,studentId:string){updateStudent(classId,studentId,s=>({...s,locked:!s.locked}));},
  lockSlot(classId:string,studentId:string,slot:AvatarSlot){updateStudent(classId,studentId,s=>({...s,locks:s.locks.includes(slot)?s.locks.filter(k=>k!==slot):[...s.locks,slot]}));},
  randomize(classId:string,studentIds:string[]){modify(classId,(c,d)=>{
    const ids=new Set(studentIds),exclude=c.students.map(s=>s.avatar);
    return replace(d,{...c,students:c.students.map(s=>{
      if(s.locked||!ids.has(s.id))return s;
      const avatar=avatarProvider.randomize(s.avatar.style,{previous:s.avatar,locks:s.locks,exclude});
      exclude.push(avatar);
      return {...s,avatar,previousAvatar:s.avatar};
    })});
  });},
  changeStyle(classId:string,style:AvatarStyle){modify(classId,(c,d)=>replace(d,{...c,style,students:c.students.map(s=>{
    if(s.locked||s.avatar.style===style)return s;
    const avatar=avatarProvider.restore({...s.avatar,style});
    if(!avatar)throw new Error('캐릭터 스타일을 변경할 수 없습니다.');
    return {...s,avatar,previousAvatar:s.avatar};
  })}));},
  customize(classId:string,studentId:string,slot:AvatarSlot,index:number){updateStudent(classId,studentId,s=>{
    if(s.locked||s.locks.includes(slot))throw new Error('먼저 캐릭터 또는 항목 잠금을 풀어 주세요.');
    return {...s,previousAvatar:s.avatar,avatar:avatarProvider.customize(s.avatar,slot,index)};
  });},
  previous(classId:string,studentId:string){updateStudent(classId,studentId,s=>{
    if(s.locked||!s.previousAvatar)throw new Error('잠금을 풀고 이전 캐릭터가 있는지 확인해 주세요.');
    return {...s,avatar:s.previousAvatar,previousAvatar:s.avatar};
  });},
  exportBackup(){return JSON.stringify(latest(),null,2);},
  restoreBackup(raw:string){commit(parse(raw),true);}
};
