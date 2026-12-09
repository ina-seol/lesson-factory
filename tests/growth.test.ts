import test from 'node:test';
import assert from 'node:assert/strict';
import {growth,LEVELS} from '../src/roster/growth';
test('every threshold, preceding point and maximum are derived from balance',()=>{
 LEVELS.forEach(([points,title],i)=>{
  assert.equal(growth(points).level,i+1);assert.equal(growth(points).title,title);
  if(i)assert.equal(growth(points-1).remaining,1);
 });
 assert.equal(growth(75).progress,.5);
 assert.equal(growth(1200).remaining,0);assert.equal(growth(1200).progress,1);
});
