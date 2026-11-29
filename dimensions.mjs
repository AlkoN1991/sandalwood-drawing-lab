const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>Math.hypot(...a);
export function measure(d,axes=[[1,0,0],[0,1,0]]){
 const v=sub(d.b,d.a);
 if(d.kind==='horizontal')return Math.abs(dot(v,axes[0]));
 if(d.kind==='vertical')return Math.abs(dot(v,axes[1]));
 if(d.kind==='angular'){const u=sub(d.a,d.vertex),w=sub(d.b,d.vertex),n=norm(u)*norm(w);return n?Math.acos(Math.max(-1,Math.min(1,dot(u,w)/n)))*180/Math.PI:null}
 return norm(v);
}
export function closestSnap(point,candidates,project,tolerance=12){
 let best=null,dist=tolerance;
 for(const c of candidates){const p=project(c.point),d=Math.hypot(p[0]-point[0],p[1]-point[1]);if(d<=dist){best=c;dist=d}}
 return best;
}
export function moveAnchor(d,key,point){if(!['a','b','vertex','placement'].includes(key))throw Error('Invalid anchor');return {...d,[key]:[...point]}}
