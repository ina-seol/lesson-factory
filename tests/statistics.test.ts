import test from 'node:test';
import assert from 'node:assert/strict';
import {statistics,periodStart,csvText,parseBreaks} from '../src/roster/statistics';
test('Korean school week and month start at local midnight',()=>{
 const now=new Date('2026-12-06T16:00:00Z');
 assert.equal(periodStart('week',now),Date.parse('2026-12-06T15:00:00Z'));
 assert.equal(periodStart('month',now),Date.parse('2026-11-30T15:00:00Z'));
});
test('earnings exclude deductions and undone operations while balances retain deductions',()=>{
 const change=(before:number,after:number,undone=false)=>({at:'2026-12-07T01:00:00Z',undone,changes:[{studentId:'s',before,after}]});
 const result=statistics([{id:'s',name:'연습',number:1,points:10}],[change(0,20),change(20,10),change(10,50,true)],'all');
 assert.equal(result.accumulated,20);assert.equal(result.balance,10);assert.equal(result.rows[0].earned,20);
 assert.deepEqual(parseBreaks('100, 30, 30'),[30,100]);assert.throws(()=>parseBreaks('-1'));
 assert.equal(csvText([['=1+2','a"b',10]]),'\uFEFF"\'=1+2","a""b","10"');
});
