export const formats=Object.freeze({A4:[210,297],A3:[297,420],A2:[420,594]});
export function defaults(){return {format:'A3',orientation:'land',frame:false,stamp:false,bom:true,dimensions:true,baseline:true,chain:false,transparency:85,hardware:true,fasteners:true,isoScale:1,frontScale:1,frontAngle:null,isoOffset:[0,0],frontOffset:[0,0],manualDimensions:[],callouts:[]}}
export function paperSize(s){const [w,h]=formats[s.format]??formats.A3;return s.orientation==='port'?[w,h]:[h,w]}
export function renderOptions(s){return [s.bom?'':'--no-bom',s.hardware?'':'--no-hardware',s.fasteners?'':'--no-fasteners',s.chain?'--chain':'',s.baseline?'--base':'',s.frontAngle===null?'':'--front-angle='+s.frontAngle,'--transparency='+s.transparency].filter(Boolean).join(' ')}
export function createSheetState(blocks){return new Map(blocks.map(b=>[String(b.id??b.title),defaults()]))}
