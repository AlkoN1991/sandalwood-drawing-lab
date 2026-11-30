// Layout uses physical A4 millimetres. Table is measured with actual SVG text.
export function fitViews(bounds,region,vertical){
 const {x,y,w,h}=region,n=bounds.length,gap=n>1?5:0;
 if(!n)return [];
 const widths=bounds.map(b=>Math.max(1,b.width)),heights=bounds.map(b=>Math.max(1,b.height));
 const sum=a=>a.reduce((s,v)=>s+v,0);
 const available=(vertical?h:w)-gap*(n-1);
 const k=Math.max(.00001,vertical?Math.min(available/sum(heights),(w-2)/Math.max(...widths)):Math.min(available/sum(widths),(h-2)/Math.max(...heights)));
 const span=(vertical?heights:widths).map(v=>v*k);
 let offset=Math.max(0,(available-sum(span))/2);
 return bounds.map((_,i)=>{const size=span[i],item={x:x+(vertical?0:offset),y:y+(vertical?offset:0),ww:vertical?w:size,ht:vertical?size:h,k};offset+=size+gap;return item});
}
export function chooseLayout({w,h,top=5,portrait,bounds,mode='auto',hasTable,measure}){
 const area={x:5,y:top,w:w-10,h:h-top-5};
 const plans=region=>{const side=fitViews(bounds,region,false),stack=fitViews(bounds,region,true);
  return mode==='side'?side:mode==='stack'?stack:(stack[0]?.k||0)>(side[0]?.k||0)?stack:side};
 if(!hasTable)return {region:area,table:null,plan:plans(area)};
 let best=null;
 const consider=(region,table)=>{
   const plan=plans(region),k=plan[0]?.k||0;
   // Prefer useful view scale, but strongly penalise unreadably small table text.
   const font=table.font*table.scale;
   const score=k*Math.pow(Math.min(1,font/3.2),3)*Math.pow(Math.min(1,font/3.6),.4);
   if(!best||score>best.score)best={region,table,plan,score};
 };
 if(portrait){
   for(const font of [3.6,3.4,3.2,3.0,2.8]){
     const width=area.w,th=measure(width,font,true),scale=Math.min(1,(area.h*.62)/Math.max(1,th)),height=th*scale;
     consider({...area,h:Math.max(1,area.h-height-5)},{x:area.x+(width-width*scale)/2,y:h-5-height,width,font,scale});
   }
 }else{
   for(const ratio of [.34,.38,.42,.46,.50,.54,.58,.62]){
     const width=area.w*ratio;
     for(const font of [3.6,3.4,3.2,3.0,2.8]){
       const th=measure(width,font,false),scale=Math.min(1,area.h/Math.max(1,th));
       const actualWidth=width*scale;
       consider({...area,w:Math.max(1,area.w-actualWidth-5)},{x:w-5-actualWidth,y:top,width,font,scale});
     }
   }
 }
 return best;
}
