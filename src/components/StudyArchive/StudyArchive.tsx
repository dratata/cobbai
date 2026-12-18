import { useEffect, useRef, useState } from 'react';
import {Trend,trendTitle} from './Trend';
import type { Lang } from '@/lib/i18n';
import type { LoadedImage } from '@/types';
import { getArchiveCopy } from '@/lib/archiveCopy';
import {
  ARCHIVE_KEY, comparableStudies, downloadText, localDate, measurementDelta, mergeStudies,
  normalizePatientCode, parseArchive, readStudies, serializeArchive, studiesCsv, validStudyDate,
  writeStudies, MAX_ARCHIVE_BYTES, type SavedStudy, type StudyDraft, type StudyView, type StudySide,
} from '@/lib/studyArchive';

interface Props { lang:Lang; code:string; date:string; image:LoadedImage|null; draft:StudyDraft|null; busy:boolean }

export default function StudyArchive({lang,code,date,image,draft,busy}:Props) {
  const text=getArchiveCopy(lang);
  const [initial]=useState(()=>{try{return {records:readStudies(),failed:false};}catch{return {records:[],failed:true};}});
  const [records,setRecords]=useState<SavedStudy[]>(initial.records);
  const [error,setError]=useState(initial.failed?text.storageError:'');
  const [message,setMessage]=useState('');
  const [search,setSearch]=useState('');
  const [trend,setTrend]=useState<{id:string;label:string}|null>(null);
  const trigger=useRef<HTMLButtonElement|null>(null);
  const selected=records.find(r=>r.id===trend?.id&&r.metrics.some(m=>m.label===trend.label));
  useEffect(()=>{
    if(trend)document.querySelector<HTMLElement>('.study-trend')?.focus();
  },[trend]);
  useEffect(()=>{setTrend(null);setBaselineId('');setCurrentId('');},[image,code,search]);
  const [notes,setNotes]=useState('');
  const [customLabel,setCustomLabel]=useState<string|null>(null);
  const [view,setView]=useState<StudyView>(draft?.view??'unknown');
  const [side,setSide]=useState<StudySide>(draft?.side??'na');
  const [savedFingerprint,setSavedFingerprint]=useState('');
  const [baselineId,setBaselineId]=useState('');
  const [currentId,setCurrentId]=useState('');
  const [metricLabel,setMetricLabel]=useState('');
  const inputRef=useRef<HTMLInputElement>(null);
  const canLabel=draft?.metrics.length===1&&draft.metrics.every(m=>m.source==='manual'||m.source==='local');
  const metrics=draft?.metrics.map(m=>canLabel?{...m,label:customLabel?.trim()||m.label}:m)??[];
  const fingerprint=JSON.stringify({code:normalizePatientCode(code),date,view,side,metrics,notes});
  const visible=records.filter(r=>r.patientCode.includes(normalizePatientCode(search))).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
  const baseline=records.find(r=>r.id===baselineId);
  const eligible=baseline?records.filter(r=>comparableStudies(baseline,r,metricLabel)):[];
  const current=eligible.find(r=>r.id===currentId);
  const delta=baseline&&current?measurementDelta(baseline,current,metricLabel):null;

  useEffect(()=>{setNotes('');setCustomLabel(null);setSavedFingerprint('');setMessage('');},[image]);
  useEffect(()=>{setCustomLabel(null);},[draft?.metrics[0]?.label]);
  useEffect(()=>{setView(draft?.view??'unknown');},[draft?.view,image]);
  useEffect(()=>{setSide(draft?.side??'na');},[draft?.side,image]);
  useEffect(()=>{
    const reload=(event:StorageEvent)=>{
      if(event.key!==ARCHIVE_KEY&&event.key!==null)return;
      try{setRecords(readStudies());setError('');}catch{setError(text.storageError);}
    };
    window.addEventListener('storage',reload);return ()=>window.removeEventListener('storage',reload);
  },[text.storageError]);
  const showError=(exception:unknown,backup=false) => {
    const reason=exception instanceof Error?exception.message:'';
    setError(reason==='archive-full'?text.full:reason==='backup-conflict'?text.conflict:backup?text.invalidBackup:text.storageError);
    setMessage('');
  };
  const save=() => {
    if(!draft||busy||!code.trim()||!validStudyDate(date)||date>localDate())return;
    try{
      const record:SavedStudy={id:crypto.randomUUID(),patientCode:normalizePatientCode(code),date,view,side,modality:draft.modality,metrics,notes,createdAt:new Date().toISOString()};
      const next=mergeStudies(readStudies(),[record]);writeStudies(next);setRecords(next);
      setSavedFingerprint(fingerprint);setMessage(text.saved);setError('');setSearch(normalizePatientCode(code));
    }catch(exception){showError(exception);}
  };
  const remove=(id:string)=>{
    if(!window.confirm(text.deleteConfirm))return;
    try{const next=readStudies().filter(r=>r.id!==id);writeStudies(next);setRecords(next);setSavedFingerprint('');setMessage(text.deleted);setError('');}
    catch(exception){showError(exception);}
  };
  const restore=async(file:File)=>{
    try{
      if(file.size>MAX_ARCHIVE_BYTES)throw new Error('invalid-backup');
      const incoming=parseArchive(await file.text());
      const next=mergeStudies(readStudies(),incoming);writeStudies(next);setRecords(next);setMessage(text.imported);setError('');
    }catch(exception){showError(exception,true);}
  };
  const exportRecords=(format:'csv'|'json')=>{
    try{
      const latest=readStudies();
      downloadText(`cobbai-${localDate()}.${format}`,format==='csv'?studiesCsv(latest):serializeArchive(latest),format==='csv'?'text/csv;charset=utf-8':'application/json');
    }catch(exception){showError(exception);}
  };
  const baselineMetric=baseline?.metrics.find(m=>m.label===metricLabel);
  const currentMetric=current?.metrics.find(m=>m.label===metricLabel);

  return <section className="study-archive" aria-label={text.title}>
    <div className="workflow-heading"><div><h2>{text.title}</h2><p>{records.length} / 500 {text.count}</p></div>
      <div className="archive-actions">
        <button className="workflow-secondary" disabled={!records.length} onClick={()=>exportRecords('csv')}>{text.csv}</button>
        <button className="workflow-secondary" disabled={!records.length} onClick={()=>exportRecords('json')}>{text.backup}</button>
        <button className="workflow-secondary" onClick={()=>inputRef.current?.click()}>{text.restore}</button>
        <input ref={inputRef} aria-label={text.restore} type="file" accept="application/json,.json" hidden onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void restore(file);}}/>
      </div>
    </div>
    <p className="workflow-hint">{text.local}</p>
    {draft&&<div className="archive-save">
      <p><strong>{normalizePatientCode(code)||'—'}</strong> · {date||'—'} · {metrics.map(m=>`${m.label}: ${m.value}° (${text.source[m.source]})`).join(' · ')}</p>
      <div className="archive-fields">
        <label>{text.view}<select value={view} onChange={e=>setView(e.target.value as StudyView)}>
          <option value="unknown">{text.unknown}</option><option value="AP">AP</option><option value="PA">PA</option><option value="lateral">Lateral</option>
        </select></label>
        {draft.modality==='foot'&&<label>{text.side}<select value={side} onChange={e=>setSide(e.target.value as StudySide)}>
          <option value="unknown">{text.unknown}</option><option value="left">{text.left}</option><option value="right">{text.right}</option>
        </select></label>}
        {canLabel&&<label>{text.label}<input value={customLabel??draft?.metrics[0]?.label??'Cobb'} maxLength={80} onChange={e=>setCustomLabel(e.target.value)}/></label>}
        <label className="archive-note">{text.notes}<input value={notes} maxLength={2000} onChange={e=>setNotes(e.target.value)}/></label>
        <button className="workflow-secondary archive-save-button" disabled={busy||!code.trim()||!validStudyDate(date)||date>localDate()||fingerprint===savedFingerprint} onClick={save}>{text.save}</button>
      </div>
      {!code.trim()&&<p className="workflow-hint">{text.needCode}</p>}
    </div>}
    {error&&<p className="archive-error" role="alert">{error}</p>}
    {message&&<p className="archive-success" role="status">{message}</p>}
    <label className="archive-search">{text.search}<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setBaselineId('');setCurrentId('');setMetricLabel('');}} maxLength={64}/></label>
    {selected&&trend&&<Trend key={JSON.stringify(trend)} records={records} study={selected} label={trend.label} lang={lang}
      close={()=>{setTrend(null);trigger.current?.focus();}}/>}
    {!visible.length?<p className="workflow-hint">{text.empty}</p>:<div className="archive-table-scroll"><table>
      <caption className="sr-only">{text.title}</caption>
      <thead><tr><th>{text.code}</th><th>{text.date}</th><th>{text.view}</th><th>{text.metric}</th><th>{text.notes}</th><th></th></tr></thead>
      <tbody>{visible.map(record=><tr key={record.id}>
        <td>{record.patientCode}<small>{record.modality==='spine'?text.spine:`${text.foot} · ${record.side==='left'?text.left:record.side==='right'?text.right:text.unknown}`}</small></td><td>{record.date}</td><td>{record.view==='unknown'?text.unknown:record.view}</td>
        <td>{record.metrics.map(m=><div key={m.label}>{m.label}: <strong>{m.value}°</strong><small>{text.source[m.source]}</small>
          {record.view!=='unknown'&&record.side!=='unknown'&&<button className="trend-link" onClick={e=>{
            trigger.current=e.currentTarget;setTrend({id:record.id,label:m.label});
          }}>{trendTitle(lang)}</button>}</div>)}</td>
        <td className="archive-note-cell">{record.notes||'—'}</td><td><button className="workflow-secondary" aria-label={`${record.patientCode} ${record.date} ${text.delete}`} onClick={()=>remove(record.id)}>{text.delete}</button></td>
      </tr>)}</tbody>
    </table></div>}
    {records.length>=2&&<details className="archive-comparison" open={!!baseline}>
      <summary>{text.compare}</summary><p className="workflow-hint">{text.compareHint}</p>
      <div className="archive-fields">
        <label>{text.baseline}<select value={baselineId} onChange={e=>{
          const study=records.find(r=>r.id===e.target.value);setBaselineId(e.target.value);setCurrentId('');setMetricLabel(study?.metrics[0].label??'');
        }}><option value="">{text.choose}</option>{visible.map(r=><option key={r.id} value={r.id}>{r.patientCode} · {r.date} · {r.view}</option>)}</select></label>
        <label>{text.metric}<select value={metricLabel} disabled={!baseline} onChange={e=>{setMetricLabel(e.target.value);setCurrentId('');}}>
          {!baseline&&<option value="">—</option>}{baseline?.metrics.map(m=><option key={m.label}>{m.label}</option>)}
        </select></label>
        <label>{text.followup}<select value={currentId} disabled={!baseline||!eligible.length} onChange={e=>setCurrentId(e.target.value)}>
          <option value="">{text.choose}</option>{eligible.map(r=><option key={r.id} value={r.id}>{r.patientCode} · {r.date} · {r.view}</option>)}
        </select></label>
      </div>
      {delta!==null&&baselineMetric&&currentMetric&&<div className="archive-delta" role="status">
        <span>{baseline?.patientCode} · {baseline?.date} → {current?.date}</span>
        <span>{baselineMetric.value}° → {currentMetric.value}°</span><strong>{text.delta}: {delta>0?'+':''}{delta}°</strong>
        {baselineMetric.source!==currentMetric.source&&<p>{text.mixed}</p>}
      </div>}
    </details>}
  </section>;
}
