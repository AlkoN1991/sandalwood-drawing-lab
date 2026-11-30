import test from 'node:test';import assert from 'node:assert/strict';import {mapBox,nearestEdge} from './dimension-label-layout.mjs';
test('rotated text measured in paper coordinates',()=>{assert.deepEqual(mapBox({x:0,y:0,width:10,height:4},{a:0,b:1,c:-1,d:0,e:20,f:30}),[16,30,4,10]);});
test('leader terminates at closest edge',()=>{assert.deepEqual(nearestEdge([10,10,20,5],0,12),[10,12]);assert.deepEqual(nearestEdge([10,10,20,5],20,40),[20,15]);});
