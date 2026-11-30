import test from 'node:test';import assert from 'node:assert/strict';import {chooseLayout,fitViews} from './auto-layout.mjs';
const bounds=[{width:500,height:740},{width:420,height:700}];
for(const [w,h,portrait] of [[297,210,false],[210,297,true]])for(const rows of [4,25,100,500])test('A4 '+w+' rows '+rows,()=>{
 const out=chooseLayout({w,h,portrait,bounds,hasTable:true,measure:(width,font,split)=>rows*(font+2)/(split?2:1)*Math.max(1,100/width)+10});
 const t=out.table,th=rows*(t.font+2)/(portrait?2:1)*Math.max(1,100/t.width)+10;
 assert.ok(t.x>=5-1e-8);assert.ok(t.y>=5-1e-8);assert.ok(t.x+t.width*t.scale<=w-5+1e-8);assert.ok(t.y+th*t.scale<=h-5+1e-8);
 for(const v of out.plan){assert.ok(v.x>=5-1e-8&&v.y>=5-1e-8);assert.ok(v.x+v.ww<=out.region.x+out.region.w+1e-8);assert.ok(v.y+v.ht<=out.region.y+out.region.h+1e-8);}
});
test('equal physical scale without arbitrary allocation',()=>{let p=fitViews(bounds,{x:5,y:5,w:200,h:200},false);assert.equal(p[0].k,p[1].k);assert.ok(p[1].x>=p[0].x+p[0].ww);});
