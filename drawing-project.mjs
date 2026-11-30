// Versioned, model-bound annotation/settings format; never contains original model geometry.
const FORMAT='sandalwood-drawings',VERSION=1;
const keys=['orientation','frame','stamp','front','layout','axonZoom','frontZoom','frontAngle','offsets','bom','hardware','fasteners','chain','baseline','dimensions','transparency','manualDimensions','calloutPositions','addedCallouts','deletedCallouts','deleted'];
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const clone=v=>JSON.parse(JSON.stringify(v));
function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(record(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
export async function fingerprint(model){const bytes=new TextEncoder().encode(canonical(model));const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');}
export const storageKey=hash=>FORMAT+':v'+VERSION+':'+hash;
export function sheetSnapshot(s){const out={};for(const k of keys)if(Object.hasOwn(s,k))out[k]=clone(k==='manualDimensions'&&Array.isArray(s[k])?Object.fromEntries(Object.entries(s[k])):s[k]);return out;}
export function makeProject(hash,name,sheets,edits,quantities){return {format:FORMAT,version:VERSION,modelHash:hash,orderName:name,sheets:[...sheets].map(([k,v])=>[k,sheetSnapshot(v)]),edits:clone([...edits]),quantities:clone([...quantities])};}
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e9;
const point=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(finite);
const text=v=>typeof v==='string'&&v.length<=2000;
function ensure(ok,msg){if(!ok)throw Error(msg);}
function pairs(v,test){return Array.isArray(v)&&v.length<=100000&&v.every(x=>Array.isArray(x)&&x.length===2&&text(x[0])&&test(x[1]))&&new Set(v.map(x=>x[0])).size===v.length;}
function objValues(v,test){return record(v)&&Object.entries(v).every(([k,x])=>!['__proto__','constructor','prototype'].includes(k)&&test(x));}
function validSheet(s){if(!record(s)||Object.keys(s).some(k=>!keys.includes(k)))return false;
 for(const k of ['frame','stamp','front','bom','hardware','fasteners','chain','baseline','dimensions','deleted'])if(k in s&&typeof s[k]!=='boolean')return false;
 for(const k of ['axonZoom','frontZoom'])if(k in s&&(!finite(s[k])||s[k]<50||s[k]>150))return false;
 if('orientation'in s&&!['port','land'].includes(s.orientation))return false;
 if('layout'in s&&!['auto','side','stack'].includes(s.layout))return false;
 if('frontAngle'in s&&![0,90,180,270].includes(s.frontAngle))return false;
 if('transparency'in s&&(!finite(s.transparency)||s.transparency<0||s.transparency>100))return false;
 if('offsets'in s&&!objValues(s.offsets,x=>point(x,2)))return false;
 if('calloutPositions'in s&&!objValues(s.calloutPositions,x=>point(x,4)))return false;
 if('addedCallouts'in s&&(!Array.isArray(s.addedCallouts)||!s.addedCallouts.every(x=>record(x)&&text(x.id)&&text(x.label)&&point(x.points,4))))return false;
 if('deletedCallouts'in s&&(!Array.isArray(s.deletedCallouts)||!s.deletedCallouts.every(text)))return false;
 if('manualDimensions'in s&&!objValues(s.manualDimensions,ds=>Array.isArray(ds)&&ds.every(d=>record(d)&&text(d.id)&&['horizontal','vertical','aligned'].includes(d.kind)&&point(d.a,2)&&point(d.b,2)&&point(d.placement,2))))return false;
 return true;}
export function parseProject(source,hash,ids){const p=JSON.parse(source);ensure(record(p)&&p.format===FORMAT&&p.version===VERSION,'Неподдерживаемый формат настроек');ensure(p.modelHash===hash,'Настройки относятся к другой модели или версии заказа');ensure(pairs(p.sheets,validSheet),'Некорректные настройки листов');ensure(!('coverDeleted'in p)||typeof p.coverDeleted==='boolean','Некорректное состояние титульного листа');ensure(!p.coverDeleted||p.sheets.some(([,s])=>!s.deleted),'В проекте нет листов');const known=new Set(ids);ensure(p.sheets.length===known.size&&p.sheets.every(([k])=>known.has(k)),'Состав блоков не совпадает');ensure(pairs(p.edits,v=>record(v)&&Object.keys(v).every(k=>['name','hidden'].includes(k))&&(!('name'in v)||text(v.name))&&(!('hidden'in v)||typeof v.hidden==='boolean')),'Некорректные правки спецификации');ensure(pairs(p.quantities,v=>Number.isSafeInteger(v)&&v>=0),'Некорректное количество');return p;}
