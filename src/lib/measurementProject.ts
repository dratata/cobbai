import type { LoadedImage } from '@/types';
import { validStudyDate } from './studyArchive';
import { validateManualWorkspace,type ManualWorkspace } from './manualWorkspace';

export const MAX_PROJECT_BYTES=8_000_000;
export interface MeasurementProject {
  format:'cobbai-manual-project'; version:1;
  image:{base64:string;mimeType:'image/png'|'image/jpeg';naturalWidth:number;naturalHeight:number};
  workspace:ManualWorkspace;
  patient:{code:string;date:string;age:string;gender:string};
  adjustments:{brightness:number;contrast:number;inverted:boolean};
  notes:string;
}
function object(value:unknown):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('invalid-project');
  return value as Record<string,unknown>;
}
function text(value:unknown,max:number):string{
  if(typeof value!=='string'||value.length>max)throw new Error('invalid-project');return value;
}
function number(value:unknown,min:number,max:number):number{
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new Error('invalid-project');return value;
}
// Inspect raster headers before asking the browser to decode untrusted project data.
function verifyRasterHeader(base64:string,mimeType:string,width:number,height:number):void{
  const bytes=Uint8Array.from(atob(base64),char=>char.charCodeAt(0));
  let actualWidth=0,actualHeight=0;
  if(mimeType==='image/png'){
    if(bytes.length<33||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')throw new Error('invalid-project');
    const view=new DataView(bytes.buffer);actualWidth=view.getUint32(16);actualHeight=view.getUint32(20);
  }else{
    let offset=2;
    while(offset<bytes.length){
      if(bytes[offset++]!==0xff)throw new Error('invalid-project');
      while(bytes[offset]===0xff)offset++;
      const marker=bytes[offset++];
      if(marker===0xda||marker===0xd9)break;
      if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue;
      if(offset+2>bytes.length)throw new Error('invalid-project');
      const length=(bytes[offset]<<8)|bytes[offset+1];
      if(length<2||offset+length>bytes.length)throw new Error('invalid-project');
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
        if(length<8)throw new Error('invalid-project');
        actualHeight=(bytes[offset+3]<<8)|bytes[offset+4];actualWidth=(bytes[offset+5]<<8)|bytes[offset+6];break;
      }
      offset+=length;
    }
  }
  if(actualWidth!==width||actualHeight!==height)throw new Error('invalid-project');
}
export function validateMeasurementProject(raw:unknown):MeasurementProject{
  const r=object(raw);if(r.format!=='cobbai-manual-project'||r.version!==1)throw new Error('invalid-project');
  const i=object(r.image),width=number(i.naturalWidth,1,4096),height=number(i.naturalHeight,1,4096);
  if(!Number.isInteger(width)||!Number.isInteger(height)||width*height>4_000_000||!['image/png','image/jpeg'].includes(i.mimeType as string))throw new Error('invalid-project');
  const base64=text(i.base64,6_000_000);
  if(!base64.length||base64.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw new Error('invalid-project');
  if(i.mimeType==='image/png'&&!base64.startsWith('iVBORw0KGgo')||i.mimeType==='image/jpeg'&&!base64.startsWith('/9j/'))throw new Error('invalid-project');
  verifyRasterHeader(base64,i.mimeType as string,width,height);
  const p=object(r.patient),code=text(p.code,64),date=text(p.date,10),age=text(p.age,8),gender=text(p.gender,10);
  if(!validStudyDate(date)||(age!==''&&(!/^\d+(\.\d+)?$/.test(age)||Number(age)<1||Number(age)>120))||!['','male','female'].includes(gender))throw new Error('invalid-project');
  const a=object(r.adjustments);if(typeof a.inverted!=='boolean')throw new Error('invalid-project');
  return {format:'cobbai-manual-project',version:1,image:{base64,mimeType:i.mimeType as 'image/png'|'image/jpeg',naturalWidth:width,naturalHeight:height},
    workspace:validateManualWorkspace(r.workspace,width,height),patient:{code,date,age,gender},
    adjustments:{brightness:number(a.brightness,-80,80),contrast:number(a.contrast,50,200),inverted:a.inverted},notes:text(r.notes,2000)};
}
export function serializeMeasurementProject(project:MeasurementProject):string{
  const value=JSON.stringify(validateMeasurementProject(project));
  if(new TextEncoder().encode(value).byteLength>MAX_PROJECT_BYTES)throw new Error('invalid-project');return value;
}
export function parseMeasurementProject(value:string):MeasurementProject{
  if(value.length>MAX_PROJECT_BYTES||new TextEncoder().encode(value).byteLength>MAX_PROJECT_BYTES)throw new Error('invalid-project');
  return validateMeasurementProject(JSON.parse(value));
}
export async function verifyProjectImage(image:MeasurementProject['image']):Promise<LoadedImage>{
  const img=new Image();
  await new Promise<void>((resolve,reject)=>{
    img.onload=()=>resolve();img.onerror=()=>reject(new Error('invalid-project'));
    img.src=`data:${image.mimeType};base64,${image.base64}`;
  });
  if(img.naturalWidth!==image.naturalWidth||img.naturalHeight!==image.naturalHeight)throw new Error('invalid-project');
  return {...image,originalBase64:'',filename:'cobbai-project'};
}
