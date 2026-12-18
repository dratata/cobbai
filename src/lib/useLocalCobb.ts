import { useEffect, useState } from 'react';
import type { LoadedImage, ImageQualityReport } from '@/types';
import { selectPair,type Detection,type LocalResponse } from './localCobb';

export function useLocalCobb(image:LoadedImage|null,quality:ImageQualityReport|null){
  const [attempt,retry]=useState(0);
  const [job,setJob]=useState<{image:LoadedImage; result:LocalResponse}>();
  const [pair,setPair]=useState<{auto:Detection;upper:number;lower:number}>();
  useEffect(()=>{
    setPair(undefined);
    if(!image||!quality){setJob(undefined);return;}
    const publish=(result:LocalResponse)=>setJob({image,result});
    const {naturalWidth:w,naturalHeight:h}=image;
    if(h<300||w<100||w/h>1.25||w/h<.16||quality.contrastRatio<.09||quality.blurVariance<3){
      publish({status:'quality'});
      return;
    }
    let stopped=false,worker:Worker|undefined;
    const stop=()=>{
      stopped=true;
      clearTimeout(timer);
      worker?.terminate();
    };
    const finish=(result:LocalResponse)=>{
      if(stopped)return;
      publish(result);
      if(result.status!=='running')stop();
    };
    const timer=setTimeout(()=>finish({status:'error'}),60_000);
    publish({status:'running',progress:0});
    const start=async()=>{
      const binary=atob(image.base64);
      const bytes=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
      const bitmap=await createImageBitmap(new Blob([bytes],{type:image.mimeType}));
      if(stopped){bitmap.close();return;}
      worker=new Worker(new URL('./localCobb.worker.ts',import.meta.url),{type:'module'});
      worker.onmessage=(event:MessageEvent<LocalResponse>)=>finish(event.data);
      worker.onerror=()=>finish({status:'error'});
      worker.postMessage(bitmap,[bitmap]);
    };
    start().catch(()=>finish({status:'error'}));
    return stop;
  },[image,quality,attempt]);
  const current=job?.image===image&&quality ? job.result : null;
  const auto=current?.status==='ready'?current.detection:null;
  const result:LocalResponse|null=auto&&pair?.auto===auto
    ? {status:'ready',detection:selectPair(auto,pair.upper,pair.lower)} : current;
  return {
    result,
    select:(upper:number,lower:number)=>{if(auto)setPair({auto,upper,lower});},
    reset:()=>setPair(undefined),
    retry:()=>retry(n=>n+1),
  };
}
