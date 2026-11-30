// Synthetic test data only. Run the actual file:// HTML with the network disabled.
import {chromium,devices} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const outline=[[0,0],[600,0],[600,700],[0,700]];
const panel={name:'1-Боковина',thickness:18,contour:outline.map(([x1,y1],i)=>{const [x2,y2]=outline[(i+1)%4];return {t:'line',x1,y1,x2,y2}}),placement:{origin:{x:0,y:0,z:0},ax:{x:1,y:0,z:0},ay:{x:0,y:1,z:0},az:{x:0,y:0,z:1}}};
const model={orderName:'Офлайн тест',format:'sandalwood-json',version:2,view:{right:[.70710678,0,-.70710678],up:[-.40824829,.81649658,-.40824829]},parts:[panel],blocks:[{id:'1',title:'1',partIdxs:[0],frontAxis:{x:0,y:0,z:1}}],drawings:{data:{parts:[{art:'1',name:'Боковина',mat:'ДСП',T:18,L:700,W:600}],blocks:[{name:'1',inst:[{pi:0}],hw:[['Конфирмат',4]]}],hw:[['Конфирмат',4]]}}};
const browser=await chromium.launch({headless:true});
try{
 for(const [name,device] of [['desktop',{viewport:{width:1280,height:900}}],['mobile',devices['Pixel 7']]]){
  const ctx=await browser.newContext({...device,acceptDownloads:true,offline:true});
  await ctx.addInitScript(()=>{globalThis.__SW_PROFILE__=true});const page=await ctx.newPage();const requests=[],errors=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',async d=>{if(d.type()==='confirm')await d.accept();else{errors.push(d.message());await d.dismiss()}});
  await page.goto(pathToFileURL(path.resolve('SandalWood_Drawings.html')).href);
  const load=async()=>{await page.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(model))});await page.waitForFunction(()=>document.querySelector('#status').textContent==='Листов: 2'||document.querySelector('#status').textContent.startsWith('Ошибка:'));assert.equal(await page.locator('#status').textContent(),'Листов: 2');assert.equal(await page.locator('svg[data-paper]').count(),2);assert.ok(await page.locator('#block-1 [data-view="axonometry"] [data-part]').count()>0);assert.ok(await page.locator('#block-1 [data-view="front"] [data-part]').count()>0);};
  await load();
  for(const key of ['frame','front','fasteners']){
   const global=page.locator('[data-global-setting="'+key+'"]'),local=page.locator('#block-1 [data-sheet-setting="'+key+'"]');
   await global.setChecked(true);assert.equal(await local.isChecked(),true);
   await global.setChecked(false);assert.equal(await local.isChecked(),false);
   await local.evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));});
   assert.equal(await global.isChecked(),true);
   await global.setChecked(key!=='frame');
  }
  assert.equal(await page.locator('.header-left button').count(),2);
  assert.equal(await page.locator('.header-right #print').count(),1);
  assert.equal(await page.locator('.bar button').filter({hasText:/^(SVG|⛶)$/}).count(),0);
  assert.equal(await page.locator('#block-1 .option-row').count(),3);
  assert.ok((await page.locator('#block-1 .option-row').nth(0).textContent()).includes('Цепочка'));
  assert.ok((await page.locator('#block-1 .option-row').nth(1).textContent()).includes('Спецификация'));
  assert.ok(!(await page.locator('body').innerText()).includes('Автономная версия SandalWood'));
  await page.locator('#block-1 details summary').first().click();
  const block=page.locator('#block-1');
  const scale=block.locator('.scale-control input').nth(1);
  const labels=()=>block.locator('[data-view="front"] text').evaluateAll(nodes=>nodes.map(t=>[t.textContent,t.getAttribute('transform')]));
  const zoom=async value=>{await scale.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},String(value));};
  await zoom(105);const normal=await labels();
  assert.ok(normal.length>0,'Dimension labels must exist');
  await block.getByRole('button',{name:'Переместить виды',exact:true}).click();
  await zoom(100);await zoom(105);
  assert.deepEqual(await labels(),normal,'Drag hit targets must not change label positions at identical zoom');
  await block.getByRole('button',{name:'Готово',exact:true}).click();
  assert.deepEqual(await labels(),normal,'Leaving move mode preserves labels');
  await page.screenshot({path:'offline-'+name+'-ui.png',fullPage:false});
  const dl=page.waitForEvent('download');await page.locator('#save-project').click();const settings=await dl;const data=JSON.parse(await fs.readFile(await settings.path(),'utf8'));assert.equal(data.sheets.length,1);assert.equal(data.format,'sandalwood-drawings');
  await page.reload();await load();
  await page.locator('#project-file').setInputFiles({name:'settings.drawings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Настройки восстановлены');
  await page.locator('#print').click();const pd=page.waitForEvent('download',{timeout:90000});await page.getByRole('button',{name:'Скачать PDF',exact:true}).click();const pdf=await pd;const bytes=await fs.readFile(await pdf.path());assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>1000);assert.ok(!bytes.includes(Buffer.from('/Subtype /Image')),'PDF must remain vector');await fs.writeFile('offline-'+name+'.pdf',bytes);
  await page.screenshot({path:'offline-'+name+'.png',fullPage:true});assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  // Same deterministic synthetic models and event sequence for baseline and candidate.
  for(const blockCount of [4,12]){
   const testModel=structuredClone(model);
   testModel.orderName='Performance '+blockCount;
   testModel.parts=[];testModel.blocks=[];testModel.drawings.data.parts=[];testModel.drawings.data.blocks=[];
   for(let i=0;i<blockCount;i++){
    const id=String(i+1),partIdxs=[],inst=[];
    for(let j=0;j<4;j++){
     const pi=testModel.parts.length,p=structuredClone(panel);p.name=(pi+1)+'-Панель';
     p.placement.origin={x:i*720,y:0,z:j*100};
     testModel.parts.push(p);partIdxs.push(pi);inst.push({pi});
     testModel.drawings.data.parts.push({art:String(pi+1),name:'Панель '+j,mat:'ДСП',T:18,L:700,W:600});
    }
    testModel.blocks.push({id,title:id,partIdxs,frontAxis:{x:0,y:0,z:1}});
    testModel.drawings.data.blocks.push({name:id,inst,hw:[['Конфирмат',4]]});
   }
   await page.reload();
   const begin=performance.now();
   await page.locator('#file').setInputFiles({name:'performance.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(testModel))});
   await page.waitForFunction(n=>document.querySelector('#status').textContent==='Листов: '+(n+1)||document.querySelector('#status').textContent.startsWith('Ошибка:'),blockCount,{timeout:120000});
   assert.equal(await page.locator('#status').textContent(),'Листов: '+(blockCount+1));
   assert.equal(await page.locator('svg[data-paper]').count(),blockCount+1);
   const importMs=performance.now()-begin;
   const phases=await page.evaluate(()=>globalThis.__SW_PROFILE_DATA__);
   const measurements=await page.evaluate(()=>{
    const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
    const time=fn=>{let t=performance.now();fn();document.querySelector('#sheets').getBoundingClientRect();return performance.now()-t};
    const flip=(el,v)=>{el.checked=v;el.dispatchEvent(new Event('change',{bubbles:true}))};
    const result={};
    for(const key of ['frame','front','fasteners']){
     const global=document.querySelector('[data-global-setting="'+key+'"]'),local=document.querySelector('#block-1 [data-sheet-setting="'+key+'"]');
     flip(global,true);flip(local,false);
     if(!global.indeterminate||global.checked)throw Error('Mixed state failed: '+key);
     const samples=[];for(let i=0;i<3;i++){samples.push(time(()=>flip(global,true)),time(()=>flip(global,false)))}
     if([...document.querySelectorAll('[data-sheet-setting="'+key+'"]')].some(x=>x.checked))throw Error('Global state failed: '+key);
     result[key]=median(samples);flip(global,key!=='frame');
    }
    const cover=document.querySelector('#sheets > section svg[data-paper]');
    const allPapers=()=>[...document.querySelectorAll('svg[data-paper]')];
    const before=allPapers();
    const frame=document.querySelector('[data-global-setting="frame"]');
    flip(frame,true);
    if(allPapers().some((el,i)=>el!==before[i]))throw Error('Frame rebuilt a paper');
    if(document.querySelectorAll('[data-sheet-frame]').length!==before.length-1)throw Error('Frame count mismatch');
    flip(frame,false);
    if(document.querySelectorAll('[data-sheet-frame]').length)throw Error('Frame removal mismatch');
    for(const key of ['front','fasteners']){
     const global=document.querySelector('[data-global-setting="'+key+'"]'),local=document.querySelector('#block-1 [data-sheet-setting="'+key+'"]');
     flip(global,true);flip(local,false);
     const mixed=allPapers();
     flip(global,true);
     const after=allPapers();
     if(after[0]!==cover||after[1]===mixed[1]||after.slice(2).some((el,i)=>el!==mixed[i+2]))throw Error('Global redraw scope: '+key);
    }
    const slider=document.querySelector('#block-1 .scale-control input');
    result.zoom=median([105,110,100].map(v=>time(()=>{slider.value=v;slider.dispatchEvent(new Event('input',{bubbles:true}))})));
    result.heapBytes=performance.memory?.usedJSHeapSize??null;Object.assign(result,globalThis.__SW_PROFILE_MEMORY__?.()??{});
    return result;
   });
   const pdfStart=performance.now();await page.locator('#print').click();const download=page.waitForEvent('download',{timeout:120000});await page.getByRole('button',{name:'Скачать PDF',exact:true}).click();const exported=await download;const pdfBytes=await fs.readFile(await exported.path());assert.equal(pdfBytes.subarray(0,5).toString(),'%PDF-');assert.ok(!pdfBytes.includes(Buffer.from('/Subtype /Image')));
   console.log('PERF '+JSON.stringify({device:name,blockCount,importMs,pdfMs:performance.now()-pdfStart,phases,...measurements}));
   assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
  }

  // Delete a block and the cover, retain the original model and persist the excluded sheets.
  const beforeDelete=await page.locator('svg[data-paper]').count();
  await page.getByRole('button',{name:'Удалить лист: Блок 1',exact:true}).click();
  assert.equal(await page.locator('#block-1').count(),0);
  assert.equal(await page.locator('svg[data-paper]').count(),beforeDelete-1);
  await page.getByRole('button',{name:'Удалить лист: Титульный лист',exact:true}).click();
  assert.equal(await page.locator('svg[data-paper]').count(),beforeDelete-2);
  const deletionDownload=page.waitForEvent('download');await page.locator('#save-project').click();
  const deletedProject=JSON.parse(await fs.readFile(await (await deletionDownload).path(),'utf8'));
  assert.equal(deletedProject.coverDeleted,true);assert.equal(deletedProject.sheets.find(([id])=>id==='1')[1].deleted,true);assert.equal(deletedProject.sheets.length,12);
  await page.locator('#project-file').setInputFiles({name:'deleted.drawings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(deletedProject))});
  await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Настройки восстановлены');
  assert.equal(await page.locator('svg[data-paper]').count(),beforeDelete-2);
  assert.equal(await page.locator('#block-1').count(),0);
  await page.locator('#print').click();const fewerPdf=page.waitForEvent('download',{timeout:120000});await page.getByRole('button',{name:'Скачать PDF',exact:true}).click();const fewerBytes=await fs.readFile(await (await fewerPdf).path());assert.equal((fewerBytes.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,beforeDelete-2);
  await page.screenshot({path:'offline-'+name+'-deleted.png',fullPage:false});
  assert.deepEqual(errors,[]);
  if(name==='mobile'){
   const large=structuredClone(model);large.orderName='20 sheets virtual';large.parts=[];large.blocks=[];large.drawings.data.parts=[];large.drawings.data.blocks=[];
   for(let i=0;i<19;i++){const id=String(i+1),partIdxs=[],inst=[];for(let j=0;j<4;j++){const pi=large.parts.length,p=structuredClone(panel);p.name=String(pi+1)+'-Панель';p.placement.origin={x:i*720,y:0,z:j*100};large.parts.push(p);partIdxs.push(pi);inst.push({pi});large.drawings.data.parts.push({art:String(pi+1),name:p.name,mat:'ДСП',T:18,L:700,W:600});}large.blocks.push({id,title:id,partIdxs,frontAxis:{x:0,y:0,z:1}});large.drawings.data.blocks.push({name:id,inst,hw:[['Конфирмат',4]]});}
   await page.reload();await page.locator('#file').setInputFiles({name:'virtual.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(large))});
   await page.waitForFunction(()=>document.querySelector('#status').textContent==='Листов: 20',{},{timeout:120000});
   assert.equal(await page.locator('#sheets > section').count(),20);
   await page.locator('#cover svg[data-paper]').waitFor({timeout:120000});
   assert.equal(await page.locator('#file').isEnabled(),true);
   for(const id of [1,8,15,19,1]){await page.locator('#block-'+id).evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await page.locator('#block-'+id+' svg[data-paper]').waitFor({timeout:120000});assert.ok(await page.locator('svg[data-paper]').count()<=3);}
   await page.locator('[data-global-setting="frame"]').setChecked(true);
   await page.locator('#block-19').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await page.locator('#block-19 [data-sheet-frame]').waitFor({timeout:120000});
   await page.screenshot({path:'offline-mobile-virtual.png'});
   await page.locator('#print').click();const streamed=page.waitForEvent('download',{timeout:120000});await page.getByRole('button',{name:'Скачать PDF',exact:true}).click();const bytes=await fs.readFile(await (await streamed).path());assert.equal((bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,20);assert.ok(!bytes.includes(Buffer.from('/Subtype /Image')));
   assert.deepEqual(errors,[]);console.log('20-sheet virtual mode, scroll, frame and streamed PDF passed');
  }
  await ctx.close();console.log(name+': offline import, save, restore, vector PDF passed');
 }
}finally{await browser.close();}
