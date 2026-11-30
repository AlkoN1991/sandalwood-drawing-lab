// Callout edits are annotations in the existing Rust SVG view coordinate system.
// No geometry measurement or model mutation is performed here.
export function restoreCallouts(outer,state,svgNode){
 const view=outer.querySelector('[data-view="axonometry"]');if(!view)return;
 for(const item of state.addedCallouts||[]){
  const [x,y,xx,yy]=item.points;
  const g=svgNode('g',{'data-role':'callout','data-part':item.label,'data-callout-id':item.id});
  g.append(svgNode('path',{d:'M'+x+' '+y+' L'+(xx+(x<xx?-25:25))+' '+yy+' H'+xx,stroke:'#444','stroke-width':.65,fill:'none'}),svgNode('circle',{cx:x,cy:y,r:1.7,fill:'#444'}),svgNode('rect',{x:xx-16,y:yy-8,width:32,height:16,rx:2,fill:'white',stroke:'#444','stroke-width':.6}));
  const text=svgNode('text',{x:xx,y:yy+4,'font-size':11,'text-anchor':'middle',fill:'#222'});text.textContent=item.label;g.append(text);view.append(g);
 }
}
export function calloutController({svgNode,state,toggle,redraw}){
 const tools=document.createElement('div');tools.className='manual-tools';tools.hidden=true;
 state.addedCallouts??=[];state.deletedCallouts??=[];
 let mode='move',anchor=null,label='',outer=null,view=null;
 const button=(title,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=fn;tools.append(b);return b};
 const input=document.createElement('input');input.placeholder='Номер позиции';input.setAttribute('aria-label','Номер позиции выноски');input.maxLength=120;input.size=12;
 const status=document.createElement('span');status.className='manual-status';
 button('Переместить',()=>setMode('move'));button('Добавить',()=>setMode('add'));button('Удалить',()=>setMode('delete'));button('Отмена',()=>setMode('move'));button('Восстановить удалённые',()=>{state.deletedCallouts=[];setMode('move')});tools.append(input,status);
 function message(){input.hidden=mode!=='add';status.textContent=mode==='move'?'Перетащите начало или подпись выноски':mode==='delete'?'Нажмите выноску для удаления':anchor?'Укажите положение подписи':'Укажите деталь или произвольную точку';}
 function setMode(m){mode=m;anchor=null;label='';input.value='';message();redraw()}
 function activate(){state.moveCallouts=true;toggle.textContent='Готово: выноски';tools.hidden=false;mode='move';anchor=null;message()}
 function deactivate(){state.moveCallouts=false;toggle.textContent='Выноски';tools.hidden=true;mode='move';anchor=null;}
 function coords(e){const m=view?.getScreenCTM();if(!m)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return [p.x,p.y]}
 function mount(svg){outer=svg;view=outer.querySelector('[data-view="axonometry"]');if(!view||!state.moveCallouts)return;outer.style.touchAction='none';view.style.touchAction='none';
  if(mode==='move')return;
  // Capture before existing drag handlers, so add/delete cannot start a drag.
  view.addEventListener('pointerdown',e=>{
   if(e.pointerType==='mouse'&&e.button!==0)return;
   e.preventDefault();e.stopImmediatePropagation();
   const g=e.target.closest('[data-role="callout"]');
   if(mode==='delete'){if(!g)return;const id=g.dataset.calloutId;if(id&&!state.deletedCallouts.includes(id)){state.deletedCallouts.push(id);redraw()}return}
   const p=coords(e);if(!p)return;
   if(!anchor){anchor=p;label=e.target.closest('[data-part]')?.dataset.part||input.value.trim();input.value=label;message();const marker=svgNode('circle',{cx:p[0],cy:p[1],r:5,fill:'white',stroke:'#1677e8','stroke-width':2,'data-edit-handle':'callout-preview'});view.append(marker);return}
   label=input.value.trim()||label;if(!label){status.textContent='Введите номер позиции, затем укажите подпись';input.focus();return}
   const id='manual:'+ (globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random());
   state.addedCallouts.push({id,label,points:[...anchor,...p]});anchor=null;label='';input.value='';message();redraw();
  },true);
  // Empty space inside the view must also be selectable.
  if(mode==='add'){const b=view.getBBox(),hit=svgNode('rect',{x:b.x-60,y:b.y-60,width:b.width+120,height:b.height+120,fill:'transparent','pointer-events':'all','data-edit-handle':'callout-surface'});view.prepend(hit);}
 }
 return {tools,activate,deactivate,mount,unmount(){outer=null;view=null;anchor=null;}};
}

// Fit the label using actual glyph bounds; retain a minimum size for short positions.
export function calloutBox(b,cx,cy,anchorX){
 const half=Math.max(16,cx-b.x+5,b.x+b.width-cx+5);
 const vertical=Math.max(8,cy-b.y+3,b.y+b.height-cy+3);
 const side=anchorX<cx?-1:1,edge=cx+side*half;
 return {x:cx-half,y:cy-vertical,width:2*half,height:2*vertical,edge,elbow:edge+side*9};
}
