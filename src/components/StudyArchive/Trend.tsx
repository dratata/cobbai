import {useState} from 'react';
import {comparableStudies,downloadText,studiesCsv,type SavedStudy} from '@/lib/studyArchive';
import {getArchiveCopy} from '@/lib/archiveCopy';
import type {Lang} from '@/lib/i18n';

const copy={
  tr:['Takip grafiği','Tüm tarihler','Son 12 ay','Aynı yöntem','Seçili seri CSV','İkinci bir çekim tarihi bulunamadı.','İlk ve son ölçüm farkı','Kapat','Aynı gün birden fazla kayıt var. Her ölçüm ayrı gösterilir.'],
  en:['Trend chart','All dates','Last 12 months','Same method','Export series CSV','No second study date found.','First to last change','Close','Multiple records on one date. Each measurement is shown separately.'],
  ar:['مخطط المتابعة','كل التواريخ','آخر ١٢ شهراً','نفس الطريقة','تصدير السلسلة CSV','لا يوجد تاريخ فحص آخر.','الفرق بين أول وآخر قياس','إغلاق','توجد سجلات متعددة في اليوم نفسه. يظهر كل قياس بشكل منفصل.']
};
export const trendTitle=(lang:Lang)=>copy[lang][0];

export function Trend({records,study,label,lang,close}:{records:SavedStudy[];study:SavedStudy;label:string;lang:Lang;close:()=>void}){
  const t=copy[lang],a=getArchiveCopy(lang);
  const [year,setYear]=useState(false);
  const [same,setSame]=useState(false);
  const reference=study.metrics.find(m=>m.label===label)!;
  const rows=records.filter(r=>r.id===study.id||comparableStudies(study,r,label)||comparableStudies(r,study,label))
    .map(r=>({r,m:r.metrics.find(m=>m.label===label)!,time:Date.parse(r.date)}))
    .filter(({m})=>!same||m.source===reference.source)
    .sort((x,y)=>x.time-y.time||x.r.createdAt.localeCompare(y.r.createdAt));
  const last=rows[rows.length-1];
  const cutoff=new Date(last.time);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear()-1);
  const series=rows.filter(row=>!year||row.time>=cutoff.getTime());
  const first=series[0];
  const values=series.map(row=>row.m.value);
  const low=Math.min(0,...values),high=Math.max(0,...values);
  const span=last.time-first.time;
  const delta=Math.round((last.m.value-first.m.value)*10)/10;
  const duplicate=new Set(series.map(row=>row.time)).size!==series.length;
  const points=series.map(({time,m})=>({x:12+296*(time-first.time)/(span||1),y:102-90*(m.value-low)/(high-low||1)}));
  return <section className="study-trend" aria-label={t[0]} tabIndex={-1}>
    <div className="workflow-heading"><h3>{study.patientCode} · {label} · {study.view} {study.modality==='foot'&&(study.side==='left'?a.left:a.right)}</h3>
      <button className="workflow-secondary" onClick={close}>{t[7]}</button></div>
    <div className="archive-actions">
      <select aria-label={t[0]} value={year?'year':'all'} onChange={e=>setYear(e.target.value==='year')}>
        <option value="all">{t[1]}</option><option value="year">{t[2]} · {last.r.date}</option>
      </select>
      <label><input type="checkbox" checked={same} onChange={e=>setSame(e.target.checked)}/> {t[3]} · {a.source[reference.source]}</label>
      <button className="workflow-secondary" onClick={()=>downloadText('cobbai-series.csv',studiesCsv(series.map(({r,m})=>({...r,metrics:[m],notes:''}))),'text/csv;charset=utf-8')}>{t[4]}</button>
    </div>
    {span>0?<><div className="workflow-heading" dir="ltr"><strong>{first.r.date}</strong><strong>{last.r.date}</strong></div>
      <svg viewBox="-35 0 355 114" aria-hidden="true" direction="ltr">
        <g fill="currentColor" fontSize="10" textAnchor="end">
          <text x="5" y="105">{low}°</text>
          {high!==low&&<text x="5" y="15">{high}°</text>}
        </g>
        <path d="M12 12H308 M12 57H308 M12 102H308" stroke="currentColor" opacity=".2"/>
        {!duplicate&&<polyline fill="none" stroke="currentColor" strokeWidth="2" points={points.map(p=>p.x+','+p.y).join(' ')}/>}
        {points.map((p,i)=><circle key={series[i].r.id} cx={p.x} cy={p.y} r="3" fill="currentColor"><title>{series[i].r.date} · {values[i]}°</title></circle>)}
      </svg>
      {!duplicate&&<strong>{t[6]} · {first.m.value}° → {last.m.value}° ({delta>0?'+':''}{delta}°)</strong>}</>:<p>{t[5]}</p>}
    {duplicate&&<p>{t[8]}</p>}
    {new Set(series.map(row=>row.m.source)).size>1&&<p>{a.mixed}</p>}
    <p className="workflow-hint">{a.compareHint}</p>
    <div className="archive-table-scroll"><table><thead><tr><th>{a.date}</th><th>{a.metric}</th></tr></thead>
      <tbody>{series.map(({r,m})=><tr key={r.id}><td>{r.date}</td><td><b>{m.value}°</b> · {a.source[m.source]}</td></tr>)}</tbody>
    </table></div>
  </section>;
}
