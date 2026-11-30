// DOM adapter: measure real SVG glyphs; Rust chooses collision-free positions.
// All dimensions keep their original measurement, anchors and dimension lines.
export function mapBox(b,m){
 const p=[[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]].map(([x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]);
 const xs=p.map(x=>x[0]),ys=p.map(x=>x[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];
}
export function nearestEdge(rect,x,y){const [a,b,w,h]=rect;return [Math.max(a,Math.min(a+w,x)),Math.max(b,Math.min(b+h,y))];}
export function resolveDimensionLabels(outer,view,engine,svgNode){
 if(!engine.layout_dimension_labels)return;
 // Undo previous presentation-only offsets before measuring again.
 view.querySelectorAll('[data-dimension-label-shift]').forEach(t=>{const original=t.getAttribute('data-dimension-label-shift');if(original)t.setAttribute('transform',original);else t.removeAttribute('transform');t.removeAttribute('data-dimension-label-shift')});
 view.querySelectorAll('[data-dimension-label-leader]').forEach(t=>t.remove());
 const matrix=view.getScreenCTM(),pageMatrix=outer.getScreenCTM();if(!matrix||!pageMatrix)return;
 const toPage=pageMatrix.inverse().multiply(matrix),fromPage=toPage.inverse();
 const boxInPage=e=>{const t=e.getScreenCTM();if(!t)return null;const b=mapBox(e.getBBox(),pageMatrix.inverse().multiply(t));return b.every(Number.isFinite)&&b[2]>0&&b[3]>0?b:null;};
 const candidates=[...view.querySelectorAll('text')].filter(t=>!t.closest('[data-edit-handle],[data-role="callout"]')&&/^-?\d+(?:[.,]\d+)?$/.test(t.textContent.trim()));
 const labels=candidates.map(t=>({t,rect:boxInPage(t),axis:/rotate\(-?90/.test(t.getAttribute('transform')||'')?'vertical':'horizontal'})).filter(x=>x.rect);
 if(!labels.length)return;
 const obstacles=[...outer.querySelectorAll('[data-role="specification"],[data-layout-view="axonometry"],[data-role="callout"]')].map(boxInPage).filter(Boolean);
 const vb=outer.viewBox.baseVal;
 let result;
 try{result=JSON.parse(engine.layout_dimension_labels(JSON.stringify({gap:.8,bounds:[3,3,vb.width-6,vb.height-6],labels:labels.map(({rect,axis})=>({rect,axis})),obstacles})));}catch(e){console.warn('Dimension label layout:',e);return;}
 let unresolved=0;
 labels.forEach(({t,rect},i)=>{
  const o=result[i];if(!o?.resolved){unresolved++;return;}if(Math.hypot(o.dx,o.dy)<.001)return;
  const original=t.getAttribute('transform')||'';
  // Convert a paper displacement into the label parent's local coordinates.
  const parent=t.parentNode.getScreenCTM();if(!parent)return;
  const m=parent.inverse().multiply(pageMatrix),dx=m.a*o.dx+m.c*o.dy,dy=m.b*o.dx+m.d*o.dy;
  t.setAttribute('data-dimension-label-shift',original);t.setAttribute('transform','translate('+dx+' '+dy+') '+original);
  // Short leader starts at the nearest edge of the original text footprint.
  const moved=[rect[0]+o.dx,rect[1]+o.dy,rect[2],rect[3]],cx=rect[0]+rect[2]/2,cy=rect[1]+rect[3]/2;
  const end=nearestEdge(moved,cx,cy),start=nearestEdge(rect,end[0],end[1]);
  const dist=Math.hypot(end[0]-start[0],end[1]-start[1]);
  if(dist>.1){const p=new DOMPoint(...start).matrixTransform(fromPage),q=new DOMPoint(...end).matrixTransform(fromPage);const k=Math.hypot(toPage.a,toPage.b);const path=svgNode('path',{d:'M'+p.x+' '+p.y+' L'+q.x+' '+q.y,stroke:'#555','stroke-width':.15/Math.max(k,.0001),fill:'none','data-dimension-label-leader':'true','pointer-events':'none'});view.append(path);}
 });
 if(unresolved)view.dataset.unresolvedDimensionLabels=String(unresolved);else delete view.dataset.unresolvedDimensionLabels;
}
