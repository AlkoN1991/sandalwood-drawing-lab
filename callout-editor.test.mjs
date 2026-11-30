import test from 'node:test';import assert from 'node:assert/strict';import {calloutBox} from './callout-editor.mjs';
test('short label retains minimum frame',()=>{const b=calloutBox({x:95,y:94,width:10,height:10},100,100,0);assert.equal(b.width,32);assert.equal(b.edge,84);});
test('long label fits all glyphs with padding and leader ends at frame',()=>{const b=calloutBox({x:40,y:90,width:120,height:15},100,100,200);assert.ok(b.x<=35);assert.ok(b.x+b.width>=165);assert.ok(b.y<=87);assert.ok(b.y+b.height>=108);assert.equal(b.edge,b.x+b.width);assert.ok(b.elbow>b.edge);});
