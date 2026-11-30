// Build a single-file, network-independent version of the existing Lab editor.
// Dependencies are installed only on the build machine, never on the user's PC.
import fs from 'node:fs/promises';
import path from 'node:path';
import {build} from 'esbuild';
const root=process.cwd(),tmp=await fs.mkdtemp(path.join(root,'.offline-'));
const read=p=>fs.readFile(p,'utf8');
const scriptSafe=s=>s.replace(/<\/script/gi,'<\\/script');
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Source anchor missing: '+a);return s.replace(a,b)};
try{
 const html=await read('editor-next.html');
 const wasm=html.match(/<script type="text\/plain" id="wasm-js">([\s\S]*?)<\/script>/)?.[1];
 const binary=html.match(/<script type="text\/plain" id="wasm-data">([\s\S]*?)<\/script>/)?.[1];
 const entry=html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
 if(!wasm||!binary||!entry)throw Error('Missing existing WASM or editor entry');
 for(const name of await fs.readdir(root))if(name.endsWith('.mjs')&&!name.endsWith('.test.mjs'))await fs.copyFile(name,path.join(tmp,name));
 await fs.writeFile(path.join(tmp,'embedded-wasm.mjs'),wasm);
 let main=replace(entry,"engine=await import(URL.createObjectURL(new Blob([document.getElementById('wasm-js').textContent],{type:'text/javascript'})))","engine=embeddedEngine");
 main="import * as embeddedEngine from './embedded-wasm.mjs';\n"+main;
 await fs.writeFile(path.join(tmp,'entry.mjs'),main);
 const fontRoot='https://raw.githubusercontent.com/notofonts/noto-fonts/ffebf8c1ee449e544955a7e813c54f9b73848eac/hinted/ttf/NotoSans/';
 const fonts={};
 for(const weight of ['Regular','Bold']){
   const res=await fetch(fontRoot+'NotoSans-'+weight+'.ttf');
   if(!res.ok)throw Error('Font download failed '+res.status);
   fonts[weight]=Buffer.from(await res.arrayBuffer()).toString('base64');
 }
 let pdf=await read(path.join(tmp,'vector-pdf.mjs'));
 const start=pdf.indexOf('async function fontData()'),end=pdf.indexOf('// Layout and PDF',start);
 if(start<0||end<0)throw Error('Font adapter not found');
 pdf=pdf.slice(0,start)+
  'async function fontData(){if(!fontsPromise)fontsPromise=Promise.resolve(Object.entries('+JSON.stringify(fonts)+').map(([weight,base64])=>({weight,base64,bytes:Uint8Array.from(atob(base64),c=>c.charCodeAt(0))})));return fontsPromise;}\n'+pdf.slice(end);
 const ls=pdf.indexOf('async function libraries()'),le=pdf.indexOf('async function fontData()',ls);
 pdf=pdf.slice(0,ls)+"async function libraries(){const ctor=globalThis.jspdf?.jsPDF;if(!ctor?.API?.svg)throw Error('Встроенный PDF-конвертер недоступен');return ctor;}\n"+pdf.slice(le);
 pdf=pdf.replace(/^const (JS|SVG|FONT)=.*;\n/gm,'').replace(/^function script\(src\).*\n/m,'');
 await fs.writeFile(path.join(tmp,'vector-pdf.mjs'),pdf);
 let settings=await read(path.join(tmp,'drawing-project.mjs'));
 settings="import {sha256} from '@noble/hashes/sha256';\n"+replace(settings,"const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);","const hash=globalThis.crypto?.subtle?await globalThis.crypto.subtle.digest('SHA-256',bytes):sha256(bytes);");
 await fs.writeFile(path.join(tmp,'drawing-project.mjs'),settings);
 const result=await build({entryPoints:[path.join(tmp,'entry.mjs')],bundle:true,format:'esm',target:'es2022',write:false,minify:false,legalComments:'inline',platform:'browser'});
 const js=await read('node_modules/jspdf/dist/jspdf.umd.min.js'),svg=await read('node_modules/svg2pdf.js/dist/svg2pdf.umd.min.js');
 const fontLicense=await fetch('https://raw.githubusercontent.com/notofonts/noto-fonts/ffebf8c1ee449e544955a7e813c54f9b73848eac/LICENSE');
 if(!fontLicense.ok)throw Error('Missing font license');
 const licenses=await Promise.all(['jspdf','svg2pdf.js','@noble/hashes'].map(async n=>{for(const name of ['LICENSE','LICENSE.md','LICENSE.txt']){try{return n+'\n'+await read('node_modules/'+n+'/'+name)}catch{}}throw Error('License missing '+n)}));
 const intro=html.slice(0,html.indexOf('<script type="text/plain" id="wasm-js">'));
 const source=(await read('source-commit.txt')).trim();
 const banner='<div style="background:#e6f3e7;color:#183820;padding:6px 10px;font:12px system-ui">Автономная версия SandalWood Drawings • WASM '+source.slice(0,7)+' • Интернет не требуется</div>';
 const output=intro.replace('<main id="sheets">',banner+'<main id="sheets">')+
  '<!-- Embedded dependency licenses\n'+[...licenses,await fontLicense.text()].join('\n\n').replace(/-->/g,'-- >')+'\n-->\n'+
  '<script type="text/plain" id="wasm-data">'+binary.trim()+'</script>\n<script>'+scriptSafe(js)+'</script>\n<script>'+scriptSafe(svg)+'</script>\n<script type="module">'+scriptSafe(result.outputFiles[0].text)+'</script></html>';
 await fs.writeFile('SandalWood_Drawings.html',output);
 console.log('Offline HTML bytes:',Buffer.byteLength(output),'WASM:',source);
}finally{await fs.rm(tmp,{recursive:true,force:true});}
