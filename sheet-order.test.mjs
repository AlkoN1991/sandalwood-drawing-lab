import {orderedBlocks} from './sheet-order.mjs';
import assert from 'node:assert/strict';
const expected=['1','2','3','3.1','3.2','3.10','4','4.1','10'];
assert.deepEqual(orderedBlocks({blocks:[...expected].reverse().map(title=>({title}))}).map(b=>b.title),expected);
assert.deepEqual(orderedBlocks({blocks:[]}),[]);
