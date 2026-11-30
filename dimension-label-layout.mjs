// DOM adapter: measure real SVG glyphs; Rust chooses collision-free positions.
// All dimensions keep their original measurement, anchors and dimension lines.
export function mapBox(b,m){
 const p=[[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]].map(([x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]);
 const xs=p.map(x=>x[0]),ys=p.map(x=>x[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];
}
export function nearestEdge(rect,x,y){const [a,b,w,h]=rect;return [Math.max(a,Math.min(a+w,x)),Math.max(b,Math.min(b+h,y))];}

// The Rust SVG dimension paths use straight M/L/H/V/l segments. Subdivide
// slanted strokes into short bounding boxes instead of blocking a large
// empty rectangle. Coordinates and stroke widths are measured in paper mm.
export function strokeBoxes(x1,y1,x2,y2,stroke=.15){
 const n=(Math.abs(x2-x1)<1e-7||Math.abs(y2-y1)<1e-7)?1:Math.max(1,Math.ceil(Math.hypot(x2-x1,y2-y1)/2));
 const out=[];for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,ax=x1+(x2-x1)*a,ay=y1+(y2-y1)*a,bx=x1+(x2-x1)*b,by=y1+(y2-y1)*b;
 out.push([Math.min(ax,bx)-stroke/2,Math.min(ay,by)-stroke/2,Math.abs(bx-ax)+stroke,Math.abs(by-ay)+stroke]);}return out;
}
export function straightSegments(d){
 const tokens=d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g)||[];
 let i=0,cmd='',x=0,y=0;const out=[];
 while(i<tokens.length){
 if(/^[a-zA-Z]$/.test(tokens[i]))cmd=tokens[i++];
 if(!/^[MmLlHhVv]$/.test(cmd))return [];
 const count=/^[HhVv]$/.test(cmd)?1:2;if(i+count>tokens.length)return [];
 const v=tokens.slice(i,i+count).map(Number);if(v.some(x=>!Number.isFinite(x)))return [];i+=count;
 const relative=cmd===cmd.toLowerCase();let xx=x,yy=y;
 if(/[MmLl]/.test(cmd)){xx=v[0]+(relative?x:0);yy=v[1]+(relative?y:0);}
 else if(/[Hh]/.test(cmd))xx=v[0]+(relative?x:0);else yy=v[0]+(relative?y:0);
 if(!/[Mm]/.test(cmd))out.push([x,y,xx,yy]);else cmd=relative?'l':'L';x=xx;y=yy;
 }return out;
}
function dimensionStrokes(view,pageMatrix){
 const out=[];
 for(const el of view.querySelectorAll('path,line')){
  if(el.closest('[data-part],[data-edit-handle],[data-role="callout"],[data-dimension-label-leader]'))continue;
  const stroke=el.getAttribute('stroke');if(!stroke||stroke==='none'||stroke==='transparent')continue;
  const matrix=el.getScreenCTM();if(!matrix)continue;
  const m=pageMatrix.inverse().multiply(matrix),k=Math.hypot(m.a,m.b);
  const width=Math.max(.05,(Number(el.getAttribute('stroke-width'))||.65)*k);
  const segments=el.localName==='line'?[['x1','y1','x2','y2'].map(n=>Number(el.getAttribute(n)))]:straightSegments(el.getAttribute('d')||'');
  for(const [x,y,xx,yy] of segments){const p=new DOMPoint(x,y).matrixTransform(m),q=new DOMPoint(xx,yy).matrixTransform(m);if([p.x,p.y,q.x,q.y].every(Number.isFinite))out.push(...strokeBoxes(p.x,p.y,q.x,q.y,width));}
 }return out;
}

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
 // Measure the drawing, never the transparent drag hit rectangle in its wrapper.
 const obstacles=[...outer.querySelectorAll('[data-role="specification"],[data-layout-view="axonometry"] > [data-view="axonometry"],[data-role="callout"]')].map(boxInPage).filter(Boolean);
 obstacles.push(...dimensionStrokes(view,pageMatrix));
 const vb=outer.viewBox.baseVal;
 let result;
 const profile=globalThis.__SW_PROFILE_DATA__,started=profile?performance.now():0;
 try{result=JSON.parse(engine.layout_dimension_labels(JSON.stringify({gap:.8,bounds:[3,3,vb.width-6,vb.height-6],labels:labels.map(({rect,axis})=>({rect,axis})),obstacles})));}catch(e){console.warn('Dimension label layout:',e);return;}finally{if(profile){const row=profile['dimension-collision-wasm']??={ms:0,count:0};row.ms+=performance.now()-started;row.count++}}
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
