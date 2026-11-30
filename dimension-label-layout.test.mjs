import test from 'node:test';import assert from 'node:assert/strict';import {mapBox,nearestEdge} from './dimension-label-layout.mjs';
test('rotated text measured in paper coordinates',()=>{assert.deepEqual(mapBox({x:0,y:0,width:10,height:4},{a:0,b:1,c:-1,d:0,e:20,f:30}),[16,30,4,10]);});
test('leader terminates at closest edge',()=>{assert.deepEqual(nearestEdge([10,10,20,5],0,12),[10,12]);assert.deepEqual(nearestEdge([10,10,20,5],20,40),[20,15]);});

import {strokeBoxes,straightSegments} from './dimension-label-layout.mjs';
test('straight dimension paths including ticks',()=>{assert.deepEqual(straightSegments('M10 20 V30 L15 35 M2 3 l8 -8 H25'),[[10,20,10,30],[10,30,15,35],[2,3,10,-5],[10,-5,25,-5]]);});
test('thin horizontal and diagonal stroke obstacles',()=>{const r=strokeBoxes(0,5,20,5,.2);assert.equal(r.length,1);assert.ok(r[0][3]<.21);const d=strokeBoxes(0,0,20,20,.2);assert.ok(d.length>10);assert.ok(d.every(b=>b[2]<2&&b[3]<2));});
