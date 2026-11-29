export function compareBlocks(a,b){
 const x=String(a.title??a.name??''),y=String(b.title??b.name??'');
 const numeric=/^\d+(\.\d+)*$/;
 if(numeric.test(x)&&numeric.test(y)){
 const p=x.split('.').map(BigInt),q=y.split('.').map(BigInt);
 for(let i=0;i<Math.min(p.length,q.length);i++){if(p[i]<q[i])return -1;if(p[i]>q[i])return 1}
 return p.length-q.length;
 }
 if(numeric.test(x)!==numeric.test(y))return numeric.test(x)?-1:1;
 return x.localeCompare(y,'ru',{numeric:true});
}
export function orderedBlocks(model){return [...(model.blocks??[])].sort(compareBlocks)}
