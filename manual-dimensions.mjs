import {resolveDimensionLabels} from './dimension-label-layout.mjs?v=3';
// UI only: all measurement and feature snapping is performed by Rust/WASM.
export function manualController({svgNode,engine,state,bar,root,redraw,onActivate}) {
  const tools=document.createElement('div'); tools.className='manual-tools';tools.hidden=true;
  const button=(label,parent,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b};
  let active=false,stage=0,a=null,b=null,selected=null,drag=null,ctx=null,preview=null;
  const records=state.manualDimensions??=(Object.create(null));
  const list=()=>records[String(state.frontAngle||0)]??=([]);
  const toggle=button('Ручные размеры',bar,()=>{if(active)deactivate();else{active=true;onActivate();state.front=true;tools.hidden=false;toggle.textContent='Готово: размеры';reset();}redraw()});
  const kind=document.createElement('select');kind.setAttribute('aria-label','Тип размера');
  for(const [value,label] of [['horizontal','Горизонтальный'],['vertical','Вертикальный'],['aligned','Наклонный']]){const o=document.createElement('option');o.value=value;o.textContent=label;kind.append(o)}
  tools.append(kind);kind.onchange=()=>{reset();paint()};
  button('Новый',tools,()=>{reset();paint()});
  button('Отмена',tools,()=>{reset();paint()});
  const del=button('Удалить',tools,()=>{const i=list().findIndex(x=>x.id===selected);if(i>=0)list().splice(i,1);reset();paint()});
  const status=document.createElement('span');status.className='manual-status';tools.append(status);
  function reset(){stage=0;a=null;b=null;selected=null;drag=null;preview=null;message()}
  function message(extra=''){del.disabled=!selected;status.textContent=extra||(selected?'Перетащите опорную точку или размерную линию': ['Укажите первую точку','Укажите вторую точку','Укажите положение размерной линии'][stage])}
  function deactivate(){active=false;tools.hidden=true;toggle.textContent='Ручные размеры';reset()}
  const uid=()=>globalThis.crypto?.randomUUID?.()||('d-'+Date.now()+'-'+Math.random().toString(36).slice(2));
  function calculate(d){return JSON.parse(engine.manual_dimension(JSON.stringify(d)))}
  function toSvg(p){const m=ctx.meta;return [m.svgOrigin[0]+(p[0]-m.origin[0])*m.scale,m.svgOrigin[1]+(m.origin[1]-p[1])*m.scale]}
  function fromEvent(e){const matrix=ctx.view.getScreenCTM();if(!matrix)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()),m=ctx.meta;return [m.origin[0]+(p.x-m.svgOrigin[0])/m.scale,m.origin[1]-(p.y-m.svgOrigin[1])/m.scale]}
  function snap(e){const p=fromEvent(e);if(!p)return null;const m=ctx.meta,t=ctx.view.getScreenCTM();const tolerance=12/(m.scale*Math.hypot(t.a,t.b));return JSON.parse(engine.manual_snap(JSON.stringify({cursor:p,tolerance,edges:m.edges,centers:m.centers||[]})))}
  function line(parent,p,q,attrs={}){const [x1,y1]=toSvg(p),[x2,y2]=toSvg(q);parent.append(svgNode('line',{x1,y1,x2,y2,stroke:'#222','stroke-width':0.8,...attrs}))}
  function circle(parent,p,r,attrs){const [cx,cy]=toSvg(p);const c=svgNode('circle',{cx,cy,r,...attrs});parent.append(c);return c}
  function paperUnit(){const m=ctx.view.getCTM(),o=ctx.outer.getCTM();if(!m||!o)return 1;const t=o.inverse().multiply(m);return 1/Math.max(.0001,Math.hypot(t.a,t.b))}
  function render(d,isPreview=false){
    let g;try{g=calculate(d)}catch{return}
    const p=svgNode('g',{'data-manual-dimension':d.id});if(isPreview)p.setAttribute('data-edit-handle','preview');ctx.layer.append(p);
    const ink=isPreview?'#64748b':'#222',u=paperUnit();
    for(const [x,y] of g.extensions)line(p,x,y,{stroke:ink,'stroke-width':.18*u});
    line(p,...g.line,{stroke:ink,'stroke-width':.22*u});
    const [x1,y1]=toSvg(g.line[0]),[x2,y2]=toSvg(g.line[1]),len=Math.hypot(x2-x1,y2-y1),dx=(x2-x1)/len,dy=(y2-y1)/len;
    for(const [x,y] of [[x1,y1],[x2,y2]])p.append(svgNode('line',{x1:x-(dx+dy)*u*1.3,y1:y-(dy-dx)*u*1.3,x2:x+(dx+dy)*u*1.3,y2:y+(dy-dx)*u*1.3,stroke:ink,'stroke-width':.22*u}));
    const [x,y]=toSvg(g.label);let angle=Math.atan2(y2-y1,x2-x1)*180/Math.PI;if(angle>90)angle-=180;if(angle< -90)angle+=180;
    const t=svgNode('text',{x,y:y-1*u,'font-size':3.2*u,'font-family':'sans-serif','text-anchor':'middle',fill:ink,stroke:'white','stroke-width':.65*u,'paint-order':'stroke',transform:'rotate('+angle+' '+x+' '+y+')'});t.textContent=Number(g.value.toFixed(2)).toString();p.append(t);
    if(active&&!isPreview){
      const hit=svgNode('line',{x1,y1,x2,y2,stroke:'transparent','stroke-width':6*u,'pointer-events':'stroke','data-edit-handle':'select'});hit.dataset.dimension=d.id;p.append(hit);
      if(selected===d.id){for(const [key,pt] of [['a',d.a],['b',d.b],['placement',g.label]]){const c=circle(p,pt,2.2*u,{fill:'#fff',stroke:'#1677e8','stroke-width':.5*u,'data-edit-handle':'dimension'});c.dataset.dimension=d.id;c.dataset.anchor=key;}}
    }
  }
  function paint(){
    if(!ctx)return;ctx.layer.replaceChildren();for(const d of list())render(d);
    if(active&&preview){if(stage===2&&a&&b)render({id:'preview',kind:kind.value,a,b,placement:preview.point},true);
      else if(stage===1&&a){line(ctx.layer,a,preview.point,{'data-edit-handle':'preview',stroke:'#1677e8','stroke-dasharray':'4 4'});}
      if(stage<2)circle(ctx.layer,preview.point,1.8*paperUnit(),{'data-edit-handle':'snap',fill:'white',stroke:'#1677e8','stroke-width':.4*paperUnit(),'pointer-events':'none'});
    }resolveDimensionLabels(ctx.outer,ctx.view,engine,svgNode);message();
  }
  function mount(outer){
    ctx=null;const view=outer.querySelector('[data-view="front"]'),meta=view?.querySelector('[data-manual-geometry]');if(!view||!meta){if(active)message('Нет 2D-вида');return;}
    const layer=svgNode('g',{'data-manual-layer':'true'});const geometry=JSON.parse(meta.textContent);ctx={outer,view,layer,meta:geometry};
    if(active){const bounds=view.getBBox(),pad=20*paperUnit(),hit=svgNode('rect',{x:bounds.x-pad,y:bounds.y-pad,width:bounds.width+2*pad,height:bounds.height+2*pad,fill:'transparent','pointer-events':'all','data-edit-handle':'manual-surface'});view.append(hit);view.style.touchAction='none';outer.style.touchAction='none';}
    view.append(layer);paint();if(!active)return;
    const stop=e=>{e.preventDefault();e.stopPropagation()};
    view.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;stop(e);const target=e.target.closest('[data-edit-handle]');const id=target?.dataset.dimension;if(id){selected=id;drag=target.dataset.anchor?{id,key:target.dataset.anchor}:null;stage=0;preview=null;if(drag)view.setPointerCapture(e.pointerId);paint();return;} if(selected){reset();paint();return;} const p=stage===2?{point:fromEvent(e)}:snap(e);if(!p?.point)return; if(stage===0){a=p.point;stage=1;}else if(stage===1){b=p.point;stage=2;}else{const d={id:uid(),kind:kind.value,a,b,placement:p.point};try{calculate(d);list().push(d);reset();selected=d.id;}catch(err){message(String(err));return;}}preview=null;paint()});
    view.addEventListener('pointermove',e=>{stop(e);if(drag){const d=list().find(v=>v.id===drag.id),p=drag.key==='placement'?fromEvent(e):snap(e)?.point;if(d&&p){const candidate={...d,[drag.key]:p};try{calculate(candidate);Object.assign(d,candidate)}catch{}paint()}return;}if(selected)return;preview=stage===2?{point:fromEvent(e),kind:'free'}:snap(e);paint()});
    view.addEventListener('pointerup',e=>{stop(e);if(drag){drag=null;if(view.hasPointerCapture(e.pointerId))view.releasePointerCapture(e.pointerId);paint()}});
    view.addEventListener('pointercancel',()=>{drag=null;preview=null;paint()});
    view.addEventListener('pointerleave',()=>{if(!drag){preview=null;paint()}});
  }
  return {tools,deactivate,mount,unmount(){reset();ctx=null;}};
}
