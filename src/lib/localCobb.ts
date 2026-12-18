import type { Point } from './spineMath';
import { manualCobb } from './manualMeasurement';

export type Body = { corners:Point[]; score:number };
export type Detection = {
  bodies:Body[];
  upper:number;
  lower:number;
  angle:number;
  spread:number|null;
  reviewAxis?:boolean;
  recovered?:'outlier'|'gap'|'extended';
  beforeCalibration?:number;
  originalAngle?:number;
  originalSpread?:number;
  crosses25?:boolean;
  beforeEdge?:number;
  axisRescue?:boolean;
};
export type Assessment=
  | {status:'ready'; detection:Detection}
  | {status:'weak'|'geometry'|'unstable'};
export type LocalResponse = Assessment
  | {status:'quality'|'error'}
  | {status:'running'; progress:number; total?:number};
export type Frame = {x:number;y:number;width:number;height:number;flip:boolean};
export const modelWidth=256, modelHeight=512;

export function placement(frame:Frame){
  const scale=Math.min(modelWidth/frame.width,modelHeight/frame.height);
  const w=Math.round(frame.width*scale), h=Math.round(frame.height*scale);
  return {w,h,left:Math.floor((modelWidth-w)/2),top:Math.floor((modelHeight-h)/2)};
}

// The model always emits 17 peaks, including for noise. Never assign vertebra names
// by index. Reject peaks outside the source and implausible corner quadrilaterals.
export function decodeBodies(marks:Float32Array,scores:Float32Array,frame:Frame):Body[]{
  if(marks.length!==136||scores.length!==17)throw new Error('Unexpected landmark format');
  const {w,h,left,top}=placement(frame);
  const bodies:Body[]=[];
  for(let i=0;i<17;i++){
    const score=scores[i];
    if(!Number.isFinite(score)||score<.35||score>1)continue;
    const corners=Array.from({length:4},(_,k)=>{
      const j=8*i+2*(frame.flip ? k^1 : k);
      const x=frame.flip ? modelWidth-marks[j] : marks[j];
      return {x:frame.x+(x-left)*frame.width/w,y:frame.y+(marks[j+1]-top)*frame.height/h};
    });
    if(corners.some(p=>!Number.isFinite(p.x+p.y)||p.x<frame.x||p.x>frame.x+frame.width||
        p.y<frame.y||p.y>frame.y+frame.height))continue;
    const [a,b,c,d]=corners;
    if(a.x>=b.x||c.x>=d.x||a.y>=c.y||b.y>=d.y)continue;
    const width=(dist(a,b)+dist(c,d))/2;
    const height=(dist(a,c)+dist(b,d))/2;
    if(width<frame.height*.018||width>frame.height*.18||height<width*.24||height>width*1.2)continue;
    if(Math.abs(tilt(a,b)-tilt(c,d))>19)continue;
    bodies.push({corners,score});
  }
  return bodies.sort((a,b)=>center(a).y-center(b).y);
}

const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const tilt=(a:Point,b:Point)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
const mean=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length;
function median(values:number[]){
  const sorted=[...values].sort((a,b)=>a-b);
  const i=Math.floor(sorted.length/2);
  return sorted.length%2 ? sorted[i] : (sorted[i-1]+sorted[i])/2;
}
const avgPoint=(ps:Point[])=>({x:mean(ps.map(p=>p.x)),y:mean(ps.map(p=>p.y))});
const center=(v:Body)=>avgPoint(v.corners);
const span=(v:Body)=>dist(v.corners[0],v.corners[1]);
export const endPoints=(bodies:Body[],upper:number,lower:number)=>
  [...bodies[upper].corners.slice(0,2),...bodies[lower].corners.slice(2)];

// The editor uses an acute angle. Don't fold an unsupported span into a
// plausible smaller angle when selecting or previewing another level.
export function pairAngle(bodies:Body[],upper:number,lower:number){
  if(!Number.isInteger(upper)||!Number.isInteger(lower)||upper<0||lower>=bodies.length||upper>=lower)return null;
  if(Math.abs(plate(bodies[upper],0)-plate(bodies[lower],2))>=90)return null;
  return manualCobb(endPoints(bodies,upper,lower));
}

export function selectPair(auto:Detection,upper:number,lower:number):Detection {
  if(auto.upper===upper&&auto.lower===lower)return auto;
  const angle=pairAngle(auto.bodies,upper,lower);
  // The stability check applies only to the automatic pair.
  if(angle===null)return auto;
  const originalAngle=auto.originalAngle??Math.max(auto.angle,auto.beforeCalibration??0,auto.beforeEdge??0);
  return {...auto,upper,lower,angle,originalAngle,originalSpread:auto.originalSpread??auto.spread??undefined,
    spread:null,beforeEdge:undefined,beforeCalibration:undefined};
}

// Change exactly one level at a time, using the same visible corners.
// Exclude obtuse spans so an alternative never silently folds below 90°.
export function adjacentPairs(d:Detection){
  return (['upper','lower'] as const).flatMap(end=>[-1,1].flatMap(step=>{
    const upper=d.upper+(end==='upper'?step:0);
    const lower=d.lower+(end==='lower'?step:0);
    const angle=pairAngle(d.bodies,upper,lower);
    if(angle===null)return [];
    return [{end,upper,lower,angle,change:+(angle-d.angle).toFixed(1)}];
  }));
}

export function preferredCenter(bodies:Body[],width:number){
  return bodies.length>=8 ? median(bodies.map(v=>center(v).x)) : width/2;
}

function matching(seed:Body,run:Body[]){
  const origin=center(seed);
  const nearest=run.reduce<Body|undefined>((best,v)=>
    !best||dist(origin,center(v))<dist(origin,center(best)) ? v : best,undefined);
  if(!nearest || dist(origin,center(nearest))>.45*Math.min(span(seed),span(nearest)))return;
  if(Math.max(...seed.corners.map((p,i)=>dist(p,nearest.corners[i])))>.64*span(seed))return;
  return nearest;
}

function candidates(runs:Body[][]){
  // Match by position instead of rank. One missed vertebra must not shift all
  // subsequent correspondences. Require support in at least three views.
  const groups=runs.flat().map(seed=>{
    const matches=runs.map(r=>matching(seed,r));
    const hits=matches.filter((v):v is Body=>!!v);
    const corners=seed.corners.map((_,i)=>avgPoint(hits.map(v=>v.corners[i])));
    return {corners,score:mean(hits.map(v=>v.score)),matches,count:hits.length};
  }).filter(v=>v.count>=3&&v.score>=.49).sort((a,b)=>b.count-a.count||b.score-a.score);
  const chosen:typeof groups=[];
  for(const v of groups){
    if(chosen.some(u=>Math.abs(center(u).y-center(v).y)<.46*Math.min(span(u),span(v))))continue;
    chosen.push(v);
    if(chosen.length===17)break;
  }
  return chosen.sort((a,b)=>center(a).y-center(b).y);
}

type Candidate=ReturnType<typeof candidates>[number];
const plate=(b:Body,index:0|2)=>tilt(b.corners[index],b.corners[index+1]);
const bodyTilt=(b:Body)=>(plate(b,0)+plate(b,2))/2;
const range=(values:number[])=>Math.max(...values)-Math.min(...values);

function smooth(values:number[],weight:number){
  return values.map((a,i)=>(1-2*weight)*a+weight*((values[i-1]??a)+(values[i+1]??a)));
}

function primaryPair(slopes:number[],weight=.05){
  let best=-Infinity, upper=0,lower=0;
  const directions=smooth(slopes,weight);
  for(let i=0;i<directions.length;i++){
    for(let j=i+3;j<directions.length;j++){
      const score=Math.abs(directions[i]-directions[j]);
      if(score>best){best=score;upper=i;lower=j;}
    }
  }
  return {upper,lower,directions};
}

// Averaging corners before searching for extrema can flatten a peak if
// adjacent vertebrae trade places as the most tilted across crops. Keep
// the consensus pair, but estimate the local peak in each view as well.
function consensusDirections(all:Candidate[],pair:ReturnType<typeof primaryPair>,extra:Body[][]){
  const {upper,lower,directions}=pair;
  const polarity=Math.sign(directions[upper]-directions[lower]);
  const localPeak=(values:number[])=>{
    let left=upper,right=lower;
    for(let i=Math.max(0,upper-2);i<=upper+2;i++){
      for(let j=Math.max(i+3,lower-2);j<=Math.min(lower+2,all.length-1);j++){
        if(polarity*(values[i]-values[j])>polarity*(values[left]-values[right])){
          left=i;
          right=j;
        }
      }
    }
    return [values[left],values[right]];
  };
  const wideMatches=extra.map(run=>all.map(b=>matching(b,run))).filter(matches=>{
    const a=matches[upper],b=matches[lower];
    // A wider crop is auxiliary, never evidence for a previously missed
    // endpoint. Only use it when it supports both accepted directions.
    return a&&b&&Math.abs(plate(a,0)-plate(all[upper],0))<=6&&
      Math.abs(plate(b,2)-plate(all[lower],2))<=6;
  });
  const observations=all.map((b,i)=>[...b.matches,...wideMatches.map(view=>view[i])]);
  const views=observations[0].map((_,view)=>all.map((b,i)=>bodyTilt(observations[i][view]??b)));
  const peaks=views.map(slopes=>localPeak(smooth(slopes,.05)));
  const centres=all.map(center);
  const tangents=centres.map((point,i)=>{
    const prev=centres[i-1]??point,next=centres[i+1]??point;
    return Math.atan2(prev.x-next.x,next.y-prev.y)*180/Math.PI;
  });
  const curve=localPeak(smooth(tangents,.25));
  const result=directions.slice();
  [upper,lower].forEach((i,k)=>{
    const base=directions[i];
    const viewDelta=mean(peaks.map(p=>p[k]))-base;
    // The centreline is only a weak check. Its tangent is not an endplate.
    const axisDelta=Math.max(-4,Math.min(4,curve[k]-base));
    result[i]=base+.65*viewDelta+.2*axisDelta;
  });
  // Small curves are especially sensitive to a single extreme corner.
  // Estimate the span in each view before averaging. Keep the same bend
  // even when another, distant curve wins in one crop.
  const size=Math.abs(result[upper]-result[lower]);
  const blend=.8*Math.max(0,Math.min(1,(27-size)/5));
  if(blend>0&&polarity){
    const spans=views.map(slopes=>{
      const view=primaryPair(slopes,Math.min(.11,.05+size*.003));
      const [a,b]=localPeak(view.directions);
      const maximum=Math.abs(view.directions[view.upper]-view.directions[view.lower]);
      return Math.min(maximum,polarity*(a-b)+1.5);
    });
    const a=plate(refinePlate(all[upper],0,result[upper]),0);
    const b=plate(refinePlate(all[lower],2,result[lower]),2);
    const estimate=mean(spans);
    // Avoid flattening a peak supported by the independent centreline.
    const axisSpan=polarity*(curve[0]-curve[1]);
    const support=Math.max(0,Math.min(3,axisSpan-estimate));
    const delta=blend*(polarity*(estimate+.2*support)-(a-b))/2;
    result[upper]=a+delta;
    result[lower]=b-delta;
  }
  return result;
}

// Limit each correction to the range actually observed for this plate.
// Preserve the midpoint and horizontal extent. Never extrapolate past
// the observed y coordinates of the same plate.
function refinePlate(body:Candidate,index:0|2,target:number):Body{
  const start=plate(body,index);
  const hits=body.matches.filter((m):m is Body=>!!m);
  const slopes=hits.map(m=>plate(m,index));
  const desired=Math.max(start-2,Math.min(...slopes),Math.min(start+2,Math.max(...slopes),target));
  if(Math.abs(start-desired)<1e-6)return body;
  const corners=body.corners.slice();
  const a=corners[index],b=corners[index+1],mid=(a.y+b.y)/2;
  const dy=(b.x-a.x)/2*Math.tan(desired*Math.PI/180);
  const left=hits.map(m=>m.corners[index].y),right=hits.map(m=>m.corners[index+1].y);
  const minDy=Math.max(mid-Math.max(...left),Math.min(...right)-mid);
  const maxDy=Math.min(mid-Math.min(...left),Math.max(...right)-mid);
  const bounded=Math.max(minDy,Math.min(maxDy,dy));
  corners[index]={x:a.x,y:mid-bounded};
  corners[index+1]={x:b.x,y:mid+bounded};
  if(corners[0].y>=corners[2].y||corners[1].y>=corners[3].y)return body;
  return {corners,score:body.score};
}

// Signed residual estimates fitted on synthetic development films. Inputs
// are angles, counts and dimensionless ratios, never source pixel sizes.
// The low and middle fits overlap to avoid a step at 25 degrees.
export function calibrateDirections(d:Detection,views:Body[][]):Detection{
  const {angle,upper,lower,bodies}=d;
  if(views.length!==6||d.spread===null||d.spread>10||d.recovered||(d.reviewAxis&&angle<55)||
     d.beforeEdge!==undefined||d.beforeCalibration!==undefined||angle<5||angle>=85||bodies.length<14)return d;
  const pts=bodies.map(center);
  const steps=pts.slice(1).map((p,i)=>dist(p,pts[i]));
  const step=median(steps);
  const widths=bodies.map(span);
  const spacing=median(steps.map((v,i)=>2*v/(widths[i]+widths[i+1])));
  const depth=median(bodies.map(({corners:c})=>dist(avgPoint(c.slice(0,2)),avgPoint(c.slice(2)))))/step;
  if(!(spacing>=.72&&spacing<=1.12&&depth>=.48&&depth<=.84)||Math.max(...steps)>2*step)return d;
  const slopes=bodies.map(bodyTilt);
  const variation=mean(slopes.slice(1).map((t,i)=>Math.abs(t-slopes[i])));
  const average=mean(slopes);
  const deviation=mean(slopes.map(t=>Math.abs(t-average)));
  const origin=avgPoint(pts);
  const gradient=mean(pts.map(p=>(p.x-origin.x)*(p.y-origin.y)))/mean(pts.map(p=>(p.y-origin.y)**2));
  const bend=Math.sqrt(mean(pts.map(p=>((p.x-origin.x)-gradient*(p.y-origin.y))**2)))/step;
  const tangent=(i:number)=>{
    const a=pts[i-1]??pts[i],b=pts[i+1]??pts[i];
    return Math.atan2(a.x-b.x,b.y-a.y)*180/Math.PI;
  };
  const a=plate(bodies[upper],0),b=plate(bodies[lower],2),sign=Math.sign(a-b);
  const tangentDelta=sign*(tangent(upper)-tangent(lower))-angle;
  const matches=bodies.map(body=>views.map(run=>matching(body,run)));
  const peaks=views.map((_,k)=>{
    const values=matches.map((row,i)=>row[k]?bodyTilt(row[k]!):slopes[i]);
    const pair=primaryPair(values,.11);
    return Math.abs(pair.directions[pair.upper]-pair.directions[pair.lower]);
  });
  const peakDelta=mean(peaks)-angle;
  if(Math.abs(peakDelta)>5||Math.abs(tangentDelta)>14)return d;
  const count=bodies.length,levels=lower-upper;
  const localGap=Math.max(...[upper-1,upper,lower-1,lower].filter(i=>i>=0&&i<steps.length)
    .map(i=>2*steps[i]/(widths[i]+widths[i+1])));
  const skewTrend=mean(bodies.map(({corners:c},i)=>
    (slopes[i]-average)*(tilt(avgPoint(c.slice(0,2)),avgPoint(c.slice(2)))-90-slopes[i])))/
    Math.max(1,mean(slopes.map(t=>(t-average)**2)));
  const shape=Math.sqrt(mean(slopes.map(t=>(t-average)**2)))/Math.max(1,range(slopes));
  const gaps=steps.map((v,i)=>2*v/(widths[i]+widths[i+1]));
  const meanGap=mean(gaps);
  const irregularity=Math.sqrt(mean(gaps.map(g=>(g-meanGap)**2)));
  const low=6.0755-.2873*angle+.1218*tangentDelta+.2899*peakDelta+11.8842*bend+
    .2946*variation-.2157*count-.1093*levels-.0575*deviation+.699*localGap+
    1.6179*skewTrend-6.4016*mean(bodies.map(v=>v.score))+1.7149*mean(steps)/mean(widths)+
    5.9192*shape-1.3247*irregularity+.0945*mean(slopes.map(Math.abs))+
    .9613*(bodies[upper].score+bodies[lower].score)/2;
  const high=2.78-.346*angle+.201*tangentDelta+.318*peakDelta+10.205*bend+
    .633*variation+.121*count-.135*levels+5.468*spacing-11.614*depth+.277*deviation;
  const weight=Math.min(1,Math.max(0,(angle-25)/10));
  let correction=low*(1-weight)+high*weight;
  // At both ends, check whether the vertebral axis AND the local
  // centreline independently favour a steeper line. Never use a tangent
  // alone to increase the correction.
  if(angle>=35&&correction>0&&spacing>.9){
    const support=(i:number,t:number,side:number)=>{
      const c=bodies[i].corners;
      const axis=tilt(avgPoint(c.slice(0,2)),avgPoint(c.slice(2)))-90;
      return Math.min(side*(axis-t),side*(tangent(i)-t));
    };
    const common=Math.min(support(upper,a,sign),support(lower,b,-sign));
    correction+=Math.max(0,Math.min(1,common-1));
  }
  let supportedPeak=false;
  if(angle>=52){
    const skew=median(bodies.map(({corners:c},i)=>
      Math.abs(tilt(avgPoint(c.slice(0,2)),avgPoint(c.slice(2)))-90-slopes[i])));
    const steep=10.69-.0881*angle+2.4291*spacing-.6077*skew+.5188*levels+
      1.351*peakDelta+2.8045*bend-.0708*variation-15.5821*depth;
    const support=[upper,lower].map((i,j)=>{
      const c=bodies[i].corners;
      const axis=tilt(avgPoint(c.slice(0,2)),avgPoint(c.slice(2)))-90;
      const signAtEnd=j?-sign:sign,base=j?b:a;
      return Math.min(signAtEnd*(axis-base),signAtEnd*(tangent(i)-base));
    });
    supportedPeak=localGap>=1.2&&skew<2&&support.every(s=>s>0)&&tangentDelta>3&&
      mean(steps)/mean(widths)>.85;
    if(supportedPeak)correction=Math.min(3,mean(support));
    else if(angle>=55){
      if(Math.abs(steep)<2.4||steep*peakDelta<=0||Math.abs(peakDelta)<.5)return d;
      if(steep<0&&tangentDelta>0&&levels<=3)return d;
      correction=steep;
    }
  }
  // Reduce the weight of the fitted correction as the curve steepens.
  // Very steep curves receive only a small corroborated adjustment.
  if(!supportedPeak)correction*=1-.5*Math.min(1,Math.max(0,(angle-43)/7));
  const limit=1+weight;
  const delta=sign*Math.max(-limit,Math.min(limit,correction/2));
  if(!Number.isFinite(delta)||Math.abs(delta)<.025)return d;
  const adjusted=bodies.slice();
  for(const [i,k,target] of [[upper,0,a+delta],[lower,2,b-delta]] as const){
    const hits=matches[i].filter((v):v is Body=>!!v);
    if(hits.length<5||range(hits.map(v=>plate(v,k)))>12)return d;
    const base=bodies[i];
    const candidate={...base,matches:[...hits,base],count:hits.length};
    const {corners,score}=refinePlate(candidate,k,target);
    adjusted[i]={corners,score};
    if(Math.abs(plate(adjusted[i],0)-plate(adjusted[i],2))>19)return d;
  }
  const value=manualCobb(endPoints(adjusted,upper,lower));
  if(value===null||value===angle||
      Math.abs(plate(adjusted[upper],0)-plate(adjusted[lower],2))>=90)return d;
  return {...d,bodies:adjusted,angle:value,beforeCalibration:angle,reviewAxis:d.reviewAxis||supportedPeak,
    crosses25:d.crosses25||(value<=25)!==(angle<=25)};
}

export function assessRuns(runs:Body[][],height:number,extra:Body[][]=[],onGap?:(a:Body,b:Body)=>void,onEdge?:()=>void):Assessment{
  return fitRuns(runs,height,false,extra,onGap,onEdge);
}

function fitRuns(runs:Body[][],height:number,checkPixels:boolean,extra:Body[][]=[],onGap?:(a:Body,b:Body)=>void,onEdge?:()=>void):Assessment{
  const all=candidates(runs);
  if(all.length<11||median(all.map(b=>b.score))<.58)return {status:'weak'};
  const ctr=all.map(center);
  if(ctr[ctr.length-1].y-ctr[0].y<height*.49)return {status:'weak'};
  const slopes=all.map(bodyTilt);
  const pair=primaryPair(slopes);
  const {upper,lower}=pair;
  // Large, consistently skewed quadrilaterals can be reproduced by every
  // crop. Inter-view agreement alone cannot detect this failure mode.
  const skew=all.map(({corners:c},i)=>{
    const axis=tilt(avgPoint(c.slice(0,2)),avgPoint(c.slice(2)))-90;
    return axis-slopes[i];
  });
  const axisDisagreement=Math.abs(skew[upper]-skew[lower]);
  const typicalSkew=median(skew.map(Math.abs));
  const broadBodies=median(all.map(span))>.07*height;
  const highTilt=Math.abs(slopes[upper]-slopes[lower])>50;
  const distorted=(broadBodies&&typicalSkew>3)||
     (highTilt&&(axisDisagreement>12||(axisDisagreement>10&&typicalSkew>2.5)));
  if(distorted&&!checkPixels)
    return {status:'geometry'};
  if(checkPixels){
    const widths=all.map(span);
    const spacing=median(ctr.slice(1).map((p,i)=>2*dist(p,ctr[i])/(widths[i]+widths[i+1])));
    if(!highTilt||all.length<14||upper===0||lower===all.length-1||axisDisagreement>=16||
       typicalSkew>5.5||mean(widths)>.077*height||spacing<.8||spacing>1.08)
      return {status:'geometry'};
  }
  for(let i=1;i<all.length;i++){
    const size=(span(all[i])+span(all[i-1]))/2;
    const gap=dist(ctr[i],ctr[i-1])/size;
    if(Math.abs(ctr[i].x-ctr[i-1].x)>size*1.6||gap>3.2)return {status:'weak'};
    // A missing segment inside the selected curve makes an apparent
    // reversal of direction unreliable, even if both endpoints are stable.
    const jump=Math.abs(slopes[i]-slopes[i-1]);
    if((i>upper&&i<=lower&&jump>30&&(gap>2||(highTilt&&gap>1.3)))||
       ((i===upper+1||i===lower)&&gap>1.7&&jump>12)){
      onGap?.(all[i-1],all[i]);
      return {status:'geometry'};
    }
  }
  const shortChain=ctr[ctr.length-1].y-ctr[0].y<height*.72;
  const edgeLimit=shortChain?5:12;
  if((lower===all.length-1&&Math.abs(slopes[lower]-slopes[lower-1])>edgeLimit)||
     (upper===0&&Math.abs(slopes[0]-slopes[1])>edgeLimit)){
    onEdge?.();
    return {status:'geometry'};
  }
  if(Math.abs(plate(all[upper],0)-plate(all[lower],2))>=90)return {status:'geometry'};
  const readings:number[]=[];
  const topTilts:number[]=[],bottomTilts:number[]=[];
  for(let i=0;i<runs.length;i++){
    const top=all[upper].matches[i],bottom=all[lower].matches[i];
    if(top)topTilts.push(plate(top,0));
    if(bottom)bottomTilts.push(plate(bottom,2));
    if(!top||!bottom)continue;
    if(Math.abs(plate(top,0)-plate(bottom,2))>=90)return {status:'geometry'};
    const measure=manualCobb(endPoints([top,bottom],0,1));
    if(measure!==null)readings.push(measure);
  }
  if(readings.length<(runs.length>=8?6:runs.length>4?4:3))return {status:'unstable'};
  const spread=range(readings);
  if(spread>12||range(topTilts)>12||range(bottomTilts)>12)
    return {status:'unstable'};
  // A strong axis disagreement can make the local extrema exaggerate an
  // already steep curve. Keep the original geometry and flag it for review.
  const reviewAxis=highTilt&&axisDisagreement>8;
  // Large axis disagreement plus unstable readings in steep curves warrants
  // a manual reading even if the individual views passed the general limit.
  if(reviewAxis&&spread>5&&Math.abs(slopes[upper]-slopes[lower])>=70)
    return {status:'geometry'};
  const directions=reviewAxis?pair.directions:consensusDirections(all,pair,extra);
  const bodies=all.map(({corners,score})=>({corners,score}));
  for(const [i,index] of [[upper,0],[lower,2]] as const){
    const {corners,score}=refinePlate(all[i],index,directions[i]);
    bodies[i]={corners,score};
  }
  if(Math.abs(plate(bodies[upper],0)-plate(bodies[lower],2))>=90)return {status:'geometry'};
  const angle=manualCobb(endPoints(bodies,upper,lower));
  if(angle===null)return {status:'weak'};
  const crosses25=Math.min(...readings,angle)<=25&&Math.max(...readings,angle)>25;
  return {status:'ready',detection:{bodies,upper,lower,angle,spread:+spread.toFixed(1),reviewAxis,crosses25}};
}

// A candidate is not a result. Only the image check can release a rejected
// axis, and only after both wide views have located the same endpoints.
export function axisProbe(runs:Body[][],height:number){
  if(runs.length!==4)return;
  const first=fitRuns(runs,height,true);
  if(first.status!=='ready')return;
  const d=first.detection;
  if(d.angle<52||d.angle>82||d.spread===null||d.spread>10)return;
  return d;
}

export function axisCandidate(runs:Body[][],height:number,extra:Body[][]){
  if(extra.length!==2)return;
  const d=axisProbe(runs,height);
  if(!d||d.spread===null)return;
  const second=fitRuns([...runs,...extra],height,true);
  if(second.status!=='ready')return;
  const wide=second.detection;
  if(Math.abs(wide.angle-d.angle)>3||wide.spread===null||wide.spread>10)return;
  for(const key of ['upper','lower'] as const){
    const seed=d.bodies[d[key]];
    if(!matching(seed,[wide.bodies[wide[key]]])||!extra.every(run=>matching(seed,run)))return;
  }
  return {...d,spread:Math.max(d.spread,wide.spread),reviewAxis:true};
}

export function needsExtraViews(result:Assessment){
  return result.status==='weak'||result.status==='unstable'||
    (result.status==='ready'&&!result.detection.reviewAxis);
}

export function initialReview(runs:Body[][],height:number){
  let gap:[Body,Body]|undefined;
  let edge=false;
  const result=assessRuns(runs,height,[],(a,b)=>{gap=[a,b];},()=>{edge=true;});
  if(result.status==='ready'){
    const {bodies,upper,lower}=result.detection;
    for(let i=upper;i<lower;i++){
      const a=bodies[i],b=bodies[i+1];
      if(dist(center(a),center(b))>1.25*(span(a)+span(b))){
        gap=[a,b];
        break;
      }
    }
  }
  const retry=(needsExtraViews(result)||!!gap||edge)&&runs.some(r=>r.length>=8);
  return {result,gap,retry,edge};
}

// Run two intermediate crops only after a failed view comparison. Do
// not use this to override a rejected axis, an obtuse angle or a weak scan.
export function canExtend(initial:ReturnType<typeof initialReview>,result:Assessment){
  return initial.retry&&(result.status==='unstable'||((!!initial.gap||initial.edge)&&result.status==='geometry'));
}

// Check every six-view subset of eight. Require the same anatomy in
// every successful fit, including evidence from each crop family.
function subsetAgreement(views:Body[][],height:number,gap?:[Body,Body]):Detection|undefined {
  const fits:Detection[]=[];
  const represented=new Set<number>();
  for(let i=0;i<7;i++)for(let j=i+1;j<8;j++){
    const result=assessRuns(views.filter((_,k)=>k!==i&&k!==j),height);
    if(result.status!=='ready')continue;
    if(result.detection.reviewAxis)return;
    fits.push(result.detection);
    for(let k=0;k<8;k++)if(k!==i&&k!==j)represented.add(k);
  }
  if(fits.length<7||represented.size<7||range(fits.map(d=>d.angle))>3)return;
  const sorted=fits.sort((a,b)=>a.angle-b.angle);
  const d=sorted[Math.floor(sorted.length/2)];
  if(d.upper===0||d.lower===d.bodies.length-1||d.angle>=85||d.bodies.length<14)return;
  if(gap){
    const [a,b]=gap;
    if(!d.bodies.some(v=>center(v).y>center(a).y+.46*span(a)&&center(v).y<center(b).y-.46*span(b)
      &&views.slice(4).filter(run=>matching(v,run)).length>=2))return;
  }
  const pairs=views.map(run=>[matching(d.bodies[d.upper],run),matching(d.bodies[d.lower],run)]);
  const readings:number[]=[];
  for(const [a,b] of pairs){
    if(!a||!b)return;
    const signed=plate(a,0)-plate(b,2);
    if(Math.abs(signed)>=90)return;
    readings.push(signed);
  }
  if(range(readings)>18)return;
  for(const key of ['upper','lower'] as const){
    const seed=d.bodies[d[key]];
    if(fits.some(v=>!matching(seed,[v.bodies[v[key]]])))return;
    const tilts=pairs.map(pair=>key==='upper'?plate(pair[0]!,0):plate(pair[1]!,2));
    const mid=median(tilts);
    if(range(tilts)>18||tilts.filter(t=>Math.abs(t-mid)>6).length>1)return;
  }
  const angles=[d.angle,...readings.map(Math.abs)];
  return {...d,recovered:'extended',spread:+range(angles).toFixed(1),
    crosses25:Math.min(...angles)<=25&&Math.max(...angles)>25};
}

export function assessExtended(runs:Body[][],height:number,extra:Body[][],middle:Body[][],result:Assessment):Assessment{
  const initial=initialReview(runs,height);
  if(runs.length!==4||extra.length!==2||middle.length!==2||!canExtend(initial,result))return result;
  const groups=[runs.slice(0,2),runs.slice(2),extra];
  const views=[...runs,...extra,...middle];
  const full=assessRuns(views,height);
  const retry=():Assessment=>{
    if(initial.edge||full.status==='weak'||(full.status==='geometry'&&!initial.gap))return result;
    const detection=subsetAgreement(views,height,initial.gap);
    return detection?{status:'ready',detection}:result;
  };
  if(full.status!=='ready')return retry();
  if(full.detection.reviewAxis)return result;
  const d=full.detection;
  if(d.upper===0||(d.lower===d.bodies.length-1&&d.angle>=35))return result;
  if(initial.gap){
    const [a,b]=initial.gap;
    if(!d.bodies.some(v=>center(v).y>center(a).y+.46*span(a)&&center(v).y<center(b).y-.46*span(b)
      &&middle.some(run=>matching(v,run))))return result;
  }
  if(initial.edge&&d.lower===d.bodies.length-1)return result;
  for(const i of [d.upper,d.lower]){
    if(!middle.every(run=>matching(d.bodies[i],run)))return result;
  }
  // Re-run with each earlier crop family removed. Require the same
  // anatomical locations, not just a similar angle elsewhere.
  let support=0;
  for(let i=0;i<groups.length;i++){
    const fit=assessRuns([...groups.filter((_,j)=>j!==i).flat(),...middle],height);
    if(fit.status!=='ready')continue;
    const v=fit.detection;
    if(Math.abs(v.angle-d.angle)>3)return result;
    if(!matching(d.bodies[d.upper],[v.bodies[v.upper]])||
        !matching(d.bodies[d.lower],[v.bodies[v.lower]]))continue;
    support++;
  }
  if(support<2){
    if(!support||d.spread===null||d.spread>8)return retry();
    // One crop pair can contain the only two observations of a missing
    // level. Check single-view omissions before accepting this rescue.
    const checks=views.map((_,i)=>assessRuns(views.filter((_,j)=>j!==i),height))
      .flatMap(v=>v.status==='ready'?[v.detection]:[]);
    if(checks.length<6||checks.some(v=>v.reviewAxis||Math.abs(v.angle-d.angle)>2||
      !matching(d.bodies[d.upper],[v.bodies[v.upper]])||
      !matching(d.bodies[d.lower],[v.bodies[v.lower]])))return retry();
  }
  return {status:'ready',detection:{...d,recovered:'extended'}};
}

export function assessViews(runs:Body[][],height:number,extra:Body[][],initial=initialReview(runs,height)):Assessment{
  const {result,gap,retry}=initial;
  if(!retry||initial.edge||runs.length!==4||extra.length!==2)return result;
  if(result.status==='ready'&&!gap)return assessRuns(runs,height,extra);
  const views=[...runs,...extra];
  const full=assessRuns(views,height);
  if(gap){
    // A wider field must actually supply a missing body in the gap.
    if(full.status!=='ready')return result;
    const {bodies,upper,lower}=full.detection;
    if(upper===0||lower===bodies.length-1||full.detection.reviewAxis)return result;
    const [start,end]=gap.map(center);
    const filled=full.detection.bodies.some(b=>{
      const y=center(b).y;
      return y>start.y+.46*span(gap[0])&&y<end.y-.46*span(gap[1])
        &&extra.every(run=>matching(b,run));
    });
    if(!filled)return result;
    const checks=views.map((_,i)=>assessRuns(views.filter((_,j)=>j!==i),height))
      .flatMap(fit=>fit.status==='ready'?[fit.detection]:[]);
    if(checks.length<4||checks.some(d=>Math.abs(d.angle-full.detection.angle)>3))return result;
    if(result.status!=='ready'&&checks.some(d=>!matching(bodies[upper],[d.bodies[d.upper]])||
        !matching(bodies[lower],[d.bodies[d.lower]])))return result;
    return {status:'ready',detection:{...full.detection,recovered:'gap'}};
  }
  if(full.status!=='unstable')return full;
  // Only discard one outlying view. All successful leave-one-out fits
  // must agree on both endpoint locations and the resulting angle.
  const fits:Detection[]=[];
  for(let i=0;i<views.length;i++){
    const fit=assessRuns(views.filter((_,j)=>j!==i),height);
    if(fit.status==='ready')fits.push(fit.detection);
  }
  const best=fits.sort((a,b)=>a.spread!-b.spread!)[0];
  if(!best||best.spread!>10||best.reviewAxis||range(fits.map(d=>d.angle))>3)return full;
  const spans=views.flatMap(run=>{
    const top=matching(best.bodies[best.upper],run),bottom=matching(best.bodies[best.lower],run);
    return top&&bottom?[plate(top,0)-plate(bottom,2)]:[];
  });
  if(spans.length<5||range(spans)>20||spans.some(s=>Math.abs(s)>=90))return full;
  function split(values:number[]){
    const mid=median(values);
    return range(values)>12&&values.filter(v=>Math.abs(v-mid)>6).length!==1;
  }
  if(split(spans))return full;
  for(const key of ['upper','lower'] as const){
    const seed=best.bodies[best[key]];
    if(fits.some(d=>!matching(seed,[d.bodies[d[key]]])))return full;
    const angles=views.map(r=>matching(seed,r)).filter((v):v is Body=>!!v)
      .map(v=>plate(v,key==='upper'?0:2));
    if(angles.length<5||range(angles)>20)return full;
    // Reject split clusters, including two opposite rotations that leave
    // the Cobb span unchanged. A single extreme must explain the conflict.
    if(split(angles))return full;
  }
  return {status:'ready',detection:{...best,recovered:'outlier'}};
}
