import { useRef,useState } from 'react';
import type { Lang } from '@/lib/i18n';
import type { LoadedImage } from '@/types';
import type { ManualWorkspace } from '@/lib/manualWorkspace';
import { getProjectCopy } from '@/lib/projectCopy';
import { serializeMeasurementProject } from '@/lib/measurementProject';
import { downloadText,localDate } from '@/lib/studyArchive';

interface Props {
  lang:Lang; image:LoadedImage|null; workspace:ManualWorkspace; code:string; date:string; age:string; gender:string; notes:string;
  brightness:number; contrast:number; inverted:boolean; enabled:boolean; busy:boolean;
  onOpen:(file:File)=>void;
  loadError?:string;
}
export default function ProjectControls(props:Props){
  const text=getProjectCopy(props.lang),input=useRef<HTMLInputElement>(null);
  const [error,setError]=useState('');
  return <section className="project-controls" aria-label={text.title}>
    <div className="workflow-heading"><strong>{text.title}</strong><div className="archive-actions">
      <button className="workflow-secondary" disabled={!props.image||!props.enabled||props.busy} onClick={()=>{
        if(!props.image)return;
        try{
          const content=serializeMeasurementProject({format:'cobbai-manual-project',version:1,image:{base64:props.image.base64,mimeType:props.image.mimeType as 'image/jpeg'|'image/png',naturalWidth:props.image.naturalWidth,naturalHeight:props.image.naturalHeight},
            workspace:props.workspace,patient:{code:props.code,date:props.date,age:props.age,gender:props.gender},notes:props.notes,
            adjustments:{brightness:props.brightness,contrast:props.contrast,inverted:props.inverted}});
          downloadText(`cobbai-project-${localDate()}.json`,content,'application/json');setError('');
        }catch{setError(text.failed);}
      }}>{text.save}</button>
      <button className="workflow-secondary" disabled={props.busy} onClick={()=>input.current?.click()}>{text.open}</button>
      <input id="measurement-project-input" ref={input} type="file" accept="application/json,.json" hidden aria-label={text.open} onChange={e=>{const file=e.target.files?.[0];e.target.value='';setError('');if(file)props.onOpen(file);}}/>
    </div></div>
    <p className="workflow-hint">{text.hint}</p>
    {(error||props.loadError)&&<p role="alert" className="archive-error">{error||props.loadError}</p>}
  </section>;
}
