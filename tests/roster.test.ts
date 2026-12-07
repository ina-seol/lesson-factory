import test from 'node:test';
import assert from 'node:assert/strict';
import {rosterActions as action,getRoster,ROSTER_KEY,rosterIssue} from '../src/roster/store';

test('class points, undo, locked avatars and backups stay consistent',()=>{
  const values=new Map<string,string>();
  let fail=false;
  const previous=Object.getOwnPropertyDescriptor(globalThis,'window');
  Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{
    getItem:(key:string)=>values.get(key)??null,
    setItem:(key:string,value:string)=>{if(fail)throw Error('quota');values.set(key,value);}
  }}});
  try{
    const room=()=>getRoster().classes.find(c=>c.id===getRoster().activeClassId)!;
    const a=room().id;
    action.bulk(a,Array.from({length:25},(_,i)=>'학생 '+(i+1)));
    assert.deepEqual(room().students.map(s=>s.number),Array.from({length:25},(_,i)=>i+1));
    const [one,two]=room().students;
    assert.throws(()=>action.edit(a,one.id,'수정',two.number));
    action.edit(a,one.id,'수정',26);
    action.award(a,[one.id,two.id],20,'게임');
    action.award(a,[one.id],-60);
    assert.deepEqual(room().students.slice(0,2).map(s=>s.points),[0,20]);
    action.undo(a);assert.equal(room().students[0].points,20);
    action.reset(a);assert.equal(room().students[1].points,0);
    action.undo(a);assert.equal(room().students[1].points,20);
    assert.throws(()=>action.award(a,[one.id],15));
    action.lock(a,two.id);action.lockSlot(a,one.id,'hair');
    action.randomize(a,[one.id,two.id]);
    assert.deepEqual(room().students[1].avatar,two.avatar);
    assert.equal(room().students[0].avatar.parts.hair,one.avatar.parts.hair);
    action.previous(a,one.id);assert.deepEqual(room().students[0].avatar,one.avatar);
    action.changeStyle(a,'pixel');assert.equal(room().students[0].avatar.style,'pixel');assert.equal(room().students[1].avatar.style,two.avatar.style);
    action.addClass('두 번째 반');const b=room().id;
    action.add(b,'새 학생',1);assert.equal(room().students.length,1);
    action.setActive(a);assert.equal(room().students.length,25);
    action.privacy(a,{hidePoints:true});action.setRanges(a,[20,40,80]);
    const backup=action.exportBackup();
    const invalid=JSON.parse(backup);invalid.classes[0].students[0].points=11;
    assert.throws(()=>action.restoreBackup(JSON.stringify(invalid)));
    assert.equal(action.exportBackup(),backup);
    fail=true;assert.throws(()=>action.award(a,[one.id],10));fail=false;
    assert.equal(action.exportBackup(),backup);
    action.remove(a,one.id);assert.equal(room().students.length,24);
    action.restoreBackup(backup);assert.deepEqual(JSON.parse(action.exportBackup()),JSON.parse(backup));
    const savedBeforeCorruption=values.get(ROSTER_KEY+'.previous');
    values.set(ROSTER_KEY,'broken');
    assert.deepEqual(getRoster(),JSON.parse(savedBeforeCorruption!));
    assert.match(rosterIssue(),/이전/);
    action.restoreBackup(backup);
    assert.equal(rosterIssue(),'');
  }finally{
    if(previous)Object.defineProperty(globalThis,'window',previous);
    else Reflect.deleteProperty(globalThis,'window');
  }
});
