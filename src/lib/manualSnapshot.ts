import { completeManualMeasurements,type ManualWorkspace } from './manualWorkspace';

export function createManualSnapshot(image:HTMLImageElement,width:number,height:number,workspace:ManualWorkspace,brightness:number,contrast:number,inverted:boolean):string{
  const measurements=completeManualMeasurements(workspace);
  const output=document.createElement('canvas');
  const scale=Math.min(Math.max(1,Math.min(4,600/width)),Math.sqrt(4_000_000/(width*height)),4096/width,4096/height);
  output.width=Math.round(width*scale);output.height=Math.round(height*scale)+Math.max(44,measurements.length*26+12);
  const ctx=output.getContext('2d');if(!ctx)throw new Error('snapshot-failed');
  ctx.filter=`brightness(${100+brightness}%) contrast(${contrast}%)${inverted?' invert(1)':''}`;
  ctx.drawImage(image,0,0,output.width,height*scale);ctx.filter='none';
  const colors=['#00e5ff','#ff4fd8','#51e9a1','#ffc857','#bda0ff','#ffffff'];
  measurements.forEach((measurement,index)=>{
    ctx.strokeStyle=colors[index];ctx.fillStyle=colors[index];ctx.lineWidth=2;
    for(const start of [0,2]){
      const a=measurement.points[start],b=measurement.points[start+1];
      ctx.beginPath();ctx.moveTo(a.x*scale,a.y*scale);ctx.lineTo(b.x*scale,b.y*scale);ctx.stroke();
    }
    measurement.points.forEach(point=>{ctx.beginPath();ctx.arc(point.x*scale,point.y*scale,3,0,Math.PI*2);ctx.fill();});
  });
  ctx.fillStyle='#071118';ctx.fillRect(0,height*scale,output.width,output.height-height*scale);
  ctx.font=`${Math.min(17,output.width/16)}px system-ui`;
  measurements.forEach((measurement,index)=>{
    ctx.fillStyle=colors[index];
    const source=measurement.origin==='local'?'Local AI':'Manual';
    const warning=measurement.localReview?' · ⚠ Review':'';
    ctx.fillText(`${measurement.label} · ${measurement.angle}° · ${source}${warning}`,8,height*scale+24+index*26,output.width-16);
  });
  return output.toDataURL('image/png');
}
