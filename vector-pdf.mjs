// Vector SVG-to-PDF export. No canvas, image encoding or raster fallback.
const JS='https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';
const SVG='https://cdn.jsdelivr.net/npm/svg2pdf.js@2.2.4/dist/svg2pdf.umd.min.js';
const FONT='https://cdn.jsdelivr.net/gh/notofonts/noto-fonts@main/hinted/ttf/NotoSans/';
let libsPromise,fontsPromise,facePromise;
function script(src){return new Promise((resolve,reject)=>{const el=document.createElement('script');el.src=src;el.onload=resolve;el.onerror=()=>{el.remove();reject(Error('Не удалось загрузить библиотеку PDF'))};document.head.append(el)});}
async function libraries(){if(!libsPromise)libsPromise=(async()=>{if(!globalThis.jspdf?.jsPDF)await script(JS);if(!globalThis.jspdf?.jsPDF?.API?.svg)await script(SVG);const ctor=globalThis.jspdf?.jsPDF;if(!ctor?.API?.svg)throw Error('Векторный конвертер недоступен');return ctor;})().catch(e=>{libsPromise=null;throw e});return libsPromise;}
async function fontData(){if(!fontsPromise)fontsPromise=Promise.all(['Regular','Bold'].map(async weight=>{const res=await fetch(FONT+'NotoSans-'+weight+'.ttf');if(!res.ok)throw Error('Не удалось загрузить шрифт PDF: '+weight);const bytes=new Uint8Array(await res.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return {weight,base64:btoa(binary),bytes};})).catch(e=>{fontsPromise=null;throw e});return fontsPromise;}
// Layout and PDF must measure exactly the same font bytes, including Cyrillic.
export async function prepareDrawingFonts(){
 if(!facePromise)facePromise=(async()=>{const fonts=await fontData();
 for(const {weight,bytes} of fonts){const face=new FontFace('NotoSans',bytes,{weight:weight==='Bold'?'700':'400',style:'normal'});await face.load();document.fonts.add(face);}
 await document.fonts.ready;return fonts;
 })().catch(e=>{facePromise=null;throw e});
 return facePromise;
}
// Retain the existing frame and its leader. If PDF font metrics are wider
// than the allotted frame, reduce the label uniformly with a small safety margin.
export function fitLabelSize(size,unitWidth,available){if(!(size>0&&unitWidth>0&&available>0))return size;return Math.min(size,available/unitWidth);}
function fitPdfCallouts(pdf,clone){
 for(const g of clone.querySelectorAll('[data-role="callout"]')){
  const t=g.querySelector('text'),r=g.querySelector('rect');if(!t||!r)continue;
  const size=Number(t.getAttribute('font-size')),w=Number(r.getAttribute('width'));
  const weight=t.getAttribute('font-weight');pdf.setFont('NotoSans',weight==='bold'||Number(weight)>=600?'bold':'normal');
  const next=fitLabelSize(size,pdf.getStringUnitWidth(t.textContent),w-10);
  if(next<size){t.setAttribute('font-size',String(next));t.style.fontSize=next+'px';}
 }
 pdf.setFont('NotoSans','normal');
}
export function pageGeometry(vb){const {width:w,height:h}=vb;if(!((w===210&&h===297)||(w===297&&h===210)))throw Error('Некорректный формат листа A4');return {w,h,orientation:w>h?'landscape':'portrait'};}
export function cleanVectorSheet(svg,w,h){const clone=svg.cloneNode(true);clone.querySelectorAll('[data-edit-handle],[data-move-handle],metadata').forEach(e=>e.remove());clone.querySelectorAll('.selected').forEach(e=>e.classList.remove('selected'));clone.setAttribute('xmlns','http://www.w3.org/2000/svg');clone.setAttribute('width',String(w));clone.setAttribute('height',String(h));clone.setAttribute('font-family','NotoSans');for(const t of clone.querySelectorAll('text,tspan')){t.setAttribute('font-family','NotoSans');t.style.fontFamily='NotoSans';}if(clone.querySelector('image,foreignObject'))throw Error('Лист содержит неподдерживаемый растровый или HTML-элемент');return clone;}
export async function createVectorPdf(pages){if(Array.isArray(pages)&&!pages.length)throw Error('Нет листов');const [jsPDF,fonts]=await Promise.all([libraries(),prepareDrawingFonts()]);let pdf=null;for await(const svg of pages){const {w,h,orientation}=pageGeometry(svg.viewBox.baseVal);if(!pdf){pdf=new jsPDF({unit:'mm',format:[w,h],orientation,compress:true,putOnlyUsedFonts:true});for(const {weight,base64} of fonts){const name='NotoSans-'+weight+'.ttf';pdf.addFileToVFS(name,base64);pdf.addFont(name,'NotoSans',weight==='Bold'?'bold':'normal');}pdf.setFont('NotoSans','normal');}else pdf.addPage([w,h],orientation);
const clone=cleanVectorSheet(svg,w,h);fitPdfCallouts(pdf,clone);await pdf.svg(clone,{x:0,y:0,width:w,height:h});}
if(!pdf)throw Error('Нет листов');return pdf;}
