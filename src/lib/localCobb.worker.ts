import { InferenceSession, Tensor, env } from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { corroboratePeak,imageReviewThreshold, refineFromImage } from './plateEvidence';
import { axisCandidate,axisProbe,assessViews,assessExtended,canExtend,calibrateDirections,initialReview,decodeBodies,modelHeight,modelWidth,placement,preferredCenter,
  type Frame,type LocalResponse } from './localCobb';

env.wasm.numThreads=1;
env.wasm.wasmPaths={wasm:new URL(wasmUrl,self.location.href).href};
env.wasm.proxy=false;

function send(message:LocalResponse){self.postMessage(message);}
function inputFor(image:ImageBitmap,frame:Frame){
  const {left,top,w,h}=placement(frame);
  const canvas=new OffscreenCanvas(modelWidth,modelHeight);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw new Error('Missing canvas');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,frame.x,frame.y,frame.width,frame.height,left,top,w,h);
  const rgba=ctx.getImageData(0,0,modelWidth,modelHeight).data;
  const pixels=new Float32Array(modelWidth*modelHeight);
  const histogram=new Uint32Array(256);
  for(let i=0;i<pixels.length;i++){
    const j=i*4;
    const v=Math.floor((299*rgba[j]+587*rgba[j+1]+114*rgba[j+2])/1000);
    histogram[v]++;
    pixels[frame.flip ? i+modelWidth-1-2*(i%modelWidth) : i]=v;
  }
  const quantile=(q:number)=>{
    let count=0;
    for(let i=0;i<256;i++){
      count+=histogram[i];
      if(count>=q*pixels.length)return i;
    }
    return 255;
  };
  const lo=quantile(.01),delta=Math.max(1,quantile(.99)-lo);
  for(let i=0;i<pixels.length;i++)pixels[i]=Math.min(1,Math.max(0,(pixels[i]-lo)/delta));
  return new Tensor('float32',pixels,[1,1,modelHeight,modelWidth]);
}

async function infer(image:ImageBitmap){
  const {width,height}=image;
  const response=await fetch('/models/spine-469a642.onnx');
  if(!response.ok)throw new Error('Missing model');
  const model=await response.arrayBuffer();
  if(model.byteLength!==6680879)throw new Error('Invalid model');
  const session=await InferenceSession.create(model,{executionProviders:['wasm']});
  try{
    const run=async(frame:Frame)=>{
      const result=await session.run({image:inputFor(image,frame)});
      return decodeBodies(result.landmarks.data as Float32Array,result.confidence.data as Float32Array,frame);
    };
    const crop=(cx:number,r:number,trim:number,flip:boolean):Frame=>{
      const h=Math.round(height*(1-2*trim)),w=Math.min(width,Math.round(r*h));
      return {x:Math.round(Math.max(0,Math.min(width-w,cx-w/2))),y:Math.round(height*trim),width:w,height:h,flip};
    };
    const first=await run(crop(width/2,.59,0,false));
    send({status:'running',progress:1});
    const cx=preferredCenter(first,width);
    const runs=[first];
    for(const frame of [crop(cx,.59,0,true),crop(cx,.52,.014,false),crop(cx,.52,.014,true)]){
      runs.push(await run(frame));
      send({status:'running',progress:runs.length});
    }
    const initial=initialReview(runs,height);
    const wide=crop(cx,.76,0,false);
    // A repeated crop adds no independent evidence on narrow films.
    const steepReview=initial.result.status==='ready'&&initial.result.detection.reviewAxis&&initial.result.detection.angle>=55;
    const axisCheck=initial.result.status==='geometry'&&!initial.gap&&!initial.edge&&axisProbe(runs,height);
    if((!initial.retry&&!steepReview&&!axisCheck)||wide.width===crop(cx,.59,0,false).width)return initial.result;
    send({status:'running',progress:4,total:6});
    const normal=await run(wide);
    send({status:'running',progress:5,total:6});
    const extra=[normal,await run({...wide,flip:true})];
    if(axisCheck){
      const candidate=axisCandidate(runs,height,extra);
      if(!candidate)return initial.result;
      const ctx=new OffscreenCanvas(width,height).getContext('2d');
      if(!ctx)return initial.result;
      ctx.drawImage(image,0,0);
      const detection=corroboratePeak(candidate,ctx.getImageData(0,0,width,height),true);
      return detection?{status:'ready' as const,detection}:initial.result;
    }
    const result=assessViews(runs,height,extra,initial);
    if(result.status==='ready'){
      return {...result,views:[...runs,...extra]};
    }
    if(!canExtend(initial,result))return result;
    const middle=crop(cx,.66,.03,false);
    send({status:'running',progress:6,total:8});
    const front=await run(middle);
    send({status:'running',progress:7,total:8});
    return assessExtended(runs,height,extra,[front,await run({...middle,flip:true})],result);
  }finally{
    await session.release();
  }
}

self.onmessage=async({data:image}:MessageEvent<ImageBitmap>)=>{
  try{
    const result=await infer(image);
    if(result.status==='ready'&&!result.detection.axisRescue&&result.detection.angle>=imageReviewThreshold){
      const {width,height}=image;
      const ctx=new OffscreenCanvas(width,height).getContext('2d');
      if(ctx){
        ctx.drawImage(image,0,0);
        const pixels=ctx.getImageData(0,0,width,height);
        const first=refineFromImage(result.detection,pixels);
        result.detection=corroboratePeak(first,pixels)??first;
      }
    }
    if(result.status==='ready'&&'views' in result){
      send({status:'ready',detection:calibrateDirections(result.detection,result.views)});
    }else send(result);
  }catch{
    send({status:'error'});
  }finally{image.close();}
};
