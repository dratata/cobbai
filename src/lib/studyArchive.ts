import type { AppModality } from '@/types';

export const ARCHIVE_KEY='cobbai_studies_v1';
export const MAX_STUDIES=500;
export const MAX_ARCHIVE_BYTES=2_000_000;
export type StudyView='AP'|'PA'|'lateral'|'unknown';
export type StudySide='left'|'right'|'unknown'|'na';
export interface SavedMetric { label:string; value:number; source:'ai'|'manual'|'corrected'|'local' }
export interface SavedStudy {
  id:string; patientCode:string; date:string; modality:AppModality; view:StudyView; side:StudySide;
  metrics:SavedMetric[]; notes:string; createdAt:string;
}
export interface StudyDraft { modality:AppModality; view:StudyView; side?:StudySide; metrics:SavedMetric[] }

export function localDate(date=new Date()):string {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export const normalizePatientCode=(code:string) => code.normalize('NFC').trim().toUpperCase();
function object(value:unknown):Record<string,unknown> {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('invalid-backup');
  return value as Record<string,unknown>;
}
function boundedText(value:unknown,max:number,required=false):string {
  if(typeof value!=='string'||value.length>max||(required&&!value.trim()))throw new Error('invalid-backup');
  return value;
}
export function validStudyDate(value:string):boolean {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;
}
export function validateStudy(value:unknown):SavedStudy {
  const r=object(value);
  const id=boundedText(r.id,80,true);
  if(!/^[\w-]+$/.test(id))throw new Error('invalid-backup');
  const patientCode=normalizePatientCode(boundedText(r.patientCode,64,true));
  if(patientCode.length>64)throw new Error('invalid-backup');
  const date=boundedText(r.date,10,true);
  if(!validStudyDate(date)||typeof r.modality!=='string'||!['spine','foot'].includes(r.modality)||typeof r.view!=='string'||!['AP','PA','lateral','unknown'].includes(r.view))throw new Error('invalid-backup');
  const side=r.side??(r.modality==='spine'?'na':'unknown');
  if(typeof side!=='string'||!['left','right','unknown','na'].includes(side)||(r.modality==='foot'&&side==='na')||(r.modality==='spine'&&side!=='na'))throw new Error('invalid-backup');
  if(!Array.isArray(r.metrics)||!r.metrics.length||r.metrics.length>10)throw new Error('invalid-backup');
  const metrics=r.metrics.map(raw=>{
    const m=object(raw), label=boundedText(m.label,80,true).trim();
    if(typeof m.value!=='number'||!Number.isFinite(m.value)||m.value<0||m.value>180||typeof m.source!=='string'||!['ai','manual','corrected','local'].includes(m.source))throw new Error('invalid-backup');
    return {label,value:m.value,source:m.source as SavedMetric['source']};
  });
  if(new Set(metrics.map(m=>m.label)).size!==metrics.length)throw new Error('invalid-backup');
  const createdAt=boundedText(r.createdAt,40,true);
  if(!Number.isFinite(Date.parse(createdAt)))throw new Error('invalid-backup');
  return {id,patientCode,date,modality:r.modality as AppModality,view:r.view as StudyView,side:side as StudySide,metrics,notes:boundedText(r.notes,2000),createdAt};
}
export function parseArchive(raw:string):SavedStudy[] {
  if(raw.length>MAX_ARCHIVE_BYTES||new TextEncoder().encode(raw).byteLength>MAX_ARCHIVE_BYTES)throw new Error('invalid-backup');
  const parsed=object(JSON.parse(raw));
  if(parsed.version!==1||!Array.isArray(parsed.studies)||parsed.studies.length>MAX_STUDIES)throw new Error('invalid-backup');
  const records=parsed.studies.map(validateStudy);
  if(new Set(records.map(r=>r.id)).size!==records.length)throw new Error('invalid-backup');
  return records;
}
export function serializeArchive(studies:SavedStudy[]):string {
  if(studies.length>MAX_STUDIES)throw new Error('archive-full');
  const serialized=JSON.stringify({version:1,studies:studies.map(validateStudy)},null,2);
  if(new TextEncoder().encode(serialized).byteLength>MAX_ARCHIVE_BYTES)throw new Error('archive-full');
  return serialized;
}
export function readStudies(storage:Storage=localStorage):SavedStudy[] {
  const raw=storage.getItem(ARCHIVE_KEY);return raw?parseArchive(raw):[];
}
export function writeStudies(studies:SavedStudy[],storage:Storage=localStorage):void {
  // Serialize and validate before touching storage; an error leaves old records intact.
  storage.setItem(ARCHIVE_KEY,serializeArchive(studies));
}
export function mergeStudies(existing:SavedStudy[],incoming:SavedStudy[]):SavedStudy[] {
  const byId=new Map(existing.map(study=>[study.id,study]));
  incoming.forEach(study=>{
    const record=validateStudy(study), current=byId.get(record.id);
    if(current&&JSON.stringify(validateStudy(current))!==JSON.stringify(record))throw new Error('backup-conflict');
    byId.set(record.id,record);
  });
  if(byId.size>MAX_STUDIES)throw new Error('archive-full');
  return [...byId.values()];
}
export function comparableStudies(baseline:SavedStudy,current:SavedStudy,label:string):boolean {
  return baseline.id!==current.id&&baseline.patientCode===current.patientCode&&baseline.modality===current.modality
    &&baseline.view!=='unknown'&&baseline.view===current.view&&current.date>=baseline.date
    &&(baseline.modality==='spine'||(baseline.side!=='unknown'&&baseline.side===current.side))
    &&baseline.metrics.some(m=>m.label===label)&&current.metrics.some(m=>m.label===label);
}
export function measurementDelta(baseline:SavedStudy,current:SavedStudy,label:string):number|null {
  if(!comparableStudies(baseline,current,label))return null;
  return Math.round((current.metrics.find(m=>m.label===label)!.value-baseline.metrics.find(m=>m.label===label)!.value)*10)/10;
}
function csvCell(value:string|number):string {
  let text=String(value);
  // Spreadsheet apps must treat user-entered codes/notes as text, never formulas.
  if(/^\s*[=+\-@]/.test(text)||/^[\t\r\n]/.test(text))text=`'${text}`;
  return `"${text.replace(/"/g,'""')}"`;
}
export function studiesCsv(studies:SavedStudy[]):string {
  const rows:(string|number)[][]=[['patient_code','study_date','modality','view','side','measurement','degrees','source','notes']];
  studies.forEach(study=>study.metrics.forEach(m=>rows.push([study.patientCode,study.date,study.modality,study.view,study.side,m.label,m.value,m.source,study.notes])));
  return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}
export function downloadText(filename:string,text:string,type:string):void {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const link=document.createElement('a');link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
