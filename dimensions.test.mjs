import assert from 'node:assert/strict';import {measure,moveAnchor,closestSnap} from './dimensions.mjs';
const d={a:[0,0,0],b:[3,4,0],kind:'aligned'};
assert.equal(measure(d),5);assert.equal(measure({...d,kind:'horizontal'}),3);assert.equal(measure({...d,kind:'vertical'}),4);
assert.equal(measure({kind:'angular',vertex:[0,0,0],a:[1,0,0],b:[0,1,0]}),90);
assert.equal(measure(moveAnchor(d,'b',[6,8,0])),10);assert.equal(measure(d),5);
assert.equal(closestSnap([2,2],[{point:[3,3,0]}],p=>p).point[0],3);
