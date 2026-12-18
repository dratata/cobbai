import { endPoints, type Body, type Detection } from './localCobb';
import { manualCobb } from './manualMeasurement';
import type { Point } from './spineMath';

type Raster=Pick<ImageData,'width'|'height'|'data'>;
const radians=Math.PI/180;
export function lineTilt(a:Point,b:Point){
  const sign=b.x<a.x?-1:1;
  return Math.atan2((b.y-a.y)*sign,Math.abs(b.x-a.x))/radians;
}

function luminance(image:Raster,x:number,y:number){
  const i=4*(x+y*image.width);
  return (.299*image.data[i]+.587*image.data[i+1]+.114*image.data[i+2])*image.data[i+3]/255;
}

function sample(image:Raster,x:number,y:number){
  const l=Math.floor(x),t=Math.floor(y);
  if(l<0||t<0||l+1>=image.width||t+1>=image.height)return NaN;
  const u=x-l,v=y-t;
  return (1-v)*((1-u)*luminance(image,l,t)+u*luminance(image,l+1,t))
    +v*((1-u)*luminance(image,l,t+1)+u*luminance(image,l+1,t+1));
}

// Search in coordinates parallel and normal to the proposed plate. A dark
// disc space should have brighter margins on both sides. Penalise distant
// lines and edges visible on only one half (e.g. a rib crossing the body).
function discDirection(image:Raster,body:Body,index:0|2){
  const a=body.corners[index],b=body.corners[index+1];
  const dx=b.x-a.x,dy=b.y-a.y,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  if(Math.hypot(dx,dy)<20)return;
  let best=-Infinity,baseline=-Infinity,delta=0;
  for(let degrees=-16;degrees<=16;degrees++){
    const slope=Math.tan(degrees*radians);
    for(let step=-15;step<=15;step++){
      const offset=.28*step/15;
      let left=0,right=0,total=0;
      for(let i=-14;i<=14;i++){
        const along=.4*i/14,across=offset+along*slope;
        const x=mx+dx*along-dy*across,y=my+dy*along+dx*across;
        const response=sample(image,x+.048*dy,y-.048*dx)+sample(image,x-.048*dy,y+.048*dx)
          -2*sample(image,x,y);
        total+=response;
        if(i<0)left+=response;
        if(i>0)right+=response;
      }
      if(!Number.isFinite(total))continue;
      const score=(.6*total/29+.4*Math.min(left,right)/14)*Math.exp(-.5*(offset/.24)**2);
      if(degrees===0)baseline=Math.max(baseline,score);
      if(score>best){best=score;delta=degrees;}
    }
  }
  if(!Number.isFinite(baseline)||best<7||Math.abs(delta)>14)return;
  const tilt=lineTilt(a,b);
  return {direction:tilt+delta,tilt,delta,score:best,strength:Math.min(1,best/20)*Math.min(1,(best-baseline)/5)};
}

function shifts(image:Raster,bodies:Body[],i:number,index:0|2){
  const a=bodies[i].corners;
  const tilt=lineTilt(a[index],a[index+1]);
  const limit=(d:number)=>Math.max(-9,Math.min(9,d));
  const evidence=discDirection(image,bodies[i],index);
  let supported=false,sum=0,weight=0,paired=0,strongPair=false;
  for(let j=Math.max(0,i-1);j<=Math.min(i+1,bodies.length-1);j++){
    for(const k of [0,2] as const){
      const edge=j===i&&index===k?evidence:discDirection(image,bodies[j],k);
      if(!edge)continue;
      // Two distinct margins of the same body can confirm an asymmetric
      // correction even when the other endpoint barely needs to rotate.
      if(j===i&&k!==index&&evidence&&Math.min(edge.score,evidence.score)>=12&&
         evidence.delta*edge.delta>0&&Math.abs(edge.direction-evidence.direction)<5){
        paired=.6*evidence.direction+.4*edge.direction-tilt;
        strongPair=Math.max(edge.strength,evidence.strength)>=.6;
      }
      if(evidence&&edge.score>=12&&k!==index&&(j===i||j===i+(index===0?-1:1))&&
         Math.abs(edge.direction-evidence.direction)<4)supported=true;
      if(Math.sign(tilt)!==Math.sign(edge.tilt)||Math.abs(edge.delta)>=14)continue;
      const w=Math.min(1,(edge.score-7)/12)*Math.max(0,Math.min(1,(Math.abs(edge.tilt)-6)/12));
      sum+=w*limit(edge.delta);
      weight+=w;
    }
  }
  // The regional estimate is shrunk toward zero with fewer than three
  // full-weight observations. No level is inferred from the array index.
  const direct=supported&&evidence&&evidence.score>=12?limit(evidence.delta)*evidence.strength:0;
  return {direct,paired,strongPair,regional:sum/Math.max(3,weight)};
}

// Rotate around the midpoint, preserving length. Never clamp a clipped
// corner independently, as that would alter the measured direction.
export function rotateLine(a:Point,b:Point,degrees:number,width:number,height:number){
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
  const c=Math.cos(degrees*radians),s=Math.sin(degrees*radians);
  const dx=(b.x-mx)*c-(b.y-my)*s,dy=(b.y-my)*c+(b.x-mx)*s;
  const points=[{x:mx-dx,y:my-dy},{x:mx+dx,y:my+dy}];
  return points.every(p=>p.x>=0&&p.y>=0&&p.x<=width&&p.y<=height)?points:null;
}

export const imageReviewThreshold=52;

// A skipped level near the extremum can flatten all model views together.
// Require a visible margin, two independent geometric directions and an
// unusual inter-centre distance. Never create a synthetic vertebral level.
function peakShift(image:Raster,d:Detection,i:number,k:0|2){
  const {bodies}=d;
  if(!bodies[i-1]||!bodies[i+1]||d.spread===null||d.spread>8||d.recovered)return 0;
  const mid=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
  const center=({corners:c}:Body)=>mid(mid(c[0],c[1]),mid(c[2],c[3]));
  const span=({corners:c}:Body)=>distance(c[0],c[1]);
  const body=bodies[i],c=body.corners;
  const gap=Math.max(...[bodies[i-1],bodies[i+1]].map(v=>2*distance(center(v),center(body))/(span(v)+span(body))));
  if(gap<1.2||gap>2)return 0;
  const normal=(a:Point,b:Point)=>Math.atan2(a.x-b.x,b.y-a.y)/radians;
  const axis=normal(mid(c[0],c[1]),mid(c[2],c[3]));
  const tangent=normal(center(bodies[i-1]),center(bodies[i+1]));
  const edge=discDirection(image,body,k);
  if(!edge||edge.score<14||Math.abs(edge.tilt)<18)return 0;
  const side=Math.sign(edge.tilt);
  const support=Math.min(side*edge.delta,side*(axis-edge.tilt),side*(tangent-edge.tilt));
  return support>=3?side*Math.min(5,support):0;
}

export function refineFromImage(d:Detection,image:Raster):Detection{
  if(d.angle<imageReviewThreshold||d.spread===null||d.beforeEdge!==undefined)return d;
  const {upper,lower}=d;
  const top=shifts(image,d.bodies,upper,0);
  const bottom=shifts(image,d.bodies,lower,2);
  // A regional correction needs evidence at both ends. An isolated peak
  // needs both geometric checks and a local gap instead.
  const agree=(x:number,y:number,min:number)=>x*y<0&&Math.min(Math.abs(x),Math.abs(y))>min;
  const peaks=[peakShift(image,d,upper,0),peakShift(image,d,lower,2)];
  const peak=peaks.some(Boolean)&&!agree(top.regional,bottom.regional,.5);
  if(!peak&&(d.angle<60||!agree(top.regional,bottom.regional,.5)))return d;
  const direct=agree(top.direct,bottom.direct,2)&&top.direct*top.regional>0&&
    Math.max(Math.abs(top.direct),Math.abs(bottom.direct))>=5;
  const paired=!direct&&(top.strongPair||bottom.strongPair)&&
    agree(top.paired,bottom.paired,.5)&&top.paired*top.regional>0&&
    Math.min(Math.abs(top.direct),Math.abs(bottom.direct))<1&&
    Math.max(Math.abs(top.paired),Math.abs(bottom.paired))>=3;
  // If one body has two concordant margins, require support from the
  // wider neighbourhood at both ends. Do not infer the missing margin.
  const asymmetric=!direct&&!paired&&agree(top.regional,bottom.regional,1)&&[top,bottom].some(side=>side.strongPair&&
    Math.abs(side.direct)>=5&&side.paired*side.direct>0&&side.regional*side.direct>0);
  if(!peak&&!direct&&!paired&&!asymmetric&&d.reviewAxis)return d;
  const shiftsByEnd=[top,bottom].map((estimate,i)=>{
    const confirmed=asymmetric&&estimate.strongPair&&estimate.direct*estimate.paired>0&&estimate.direct*estimate.regional>0;
    return peak?peaks[i]:direct||confirmed?estimate.direct*.65:paired?Math.max(-5.85,Math.min(5.85,estimate.paired)):
      Math.max(-1.5,Math.min(1.5,estimate.regional*.4));
  });
  return adjust(d,image,shiftsByEnd,peak);
}

function adjust(d:Detection,image:Raster,angles:number[],flag:boolean){
  const {upper,lower}=d;
  const bodies=d.bodies.slice();
  for(const [i,index] of [[upper,0],[lower,2]] as const){
    const corners=bodies[i].corners.slice();
    const shift=angles[index/2];
    const line=rotateLine(corners[index],corners[index+1],shift,image.width,image.height);
    if(!line||line[0].x>=line[1].x)return d;
    corners.splice(index,2,...line);
    if(corners[0].y>=corners[2].y||corners[1].y>=corners[3].y||
       Math.abs(lineTilt(corners[0],corners[1])-lineTilt(corners[2],corners[3]))>19)return d;
    bodies[i]={...bodies[i],corners};
  }
  const points=endPoints(bodies,upper,lower);
  const [a,b,c,e]=points;
  const signed=lineTilt(a,b)-lineTilt(c,e);
  if(Math.abs(signed)>=90)return d;
  const angle=manualCobb(points);
  if(angle===null||angle===d.angle)return d;
  return {...d,bodies,angle,beforeEdge:d.angle,reviewAxis:flag||d.reviewAxis};
}

function hasLongStep(d:Detection){
  const length=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
  const center=({corners:c}:Body)=>({x:c.reduce((s,p)=>s+p.x,0)/4,y:c.reduce((s,p)=>s+p.y,0)/4});
  const width=({corners:c}:Body)=>length(c[0],c[1]);
  for(let i=d.upper;i<d.lower;i++){
    const a=d.bodies[i],b=d.bodies[i+1];
    if(length(center(a),center(b))>.61*(width(a)+width(b)))return true;
  }
  return false;
}

// Check whether the disc margins consistently favour steeper directions.
// Require independent support near BOTH endpoints and across the chain.
export function corroboratePeak(d:Detection,image:Raster,rescue=false):Detection|undefined {
  const fallback=rescue?undefined:d;
  if(d.angle<52||d.angle>82||d.spread===null||d.spread>10||d.beforeEdge!==undefined||
     d.beforeCalibration!==undefined||d.recovered||d.axisRescue||d.bodies.length<14||
     (!rescue&&!hasLongStep(d)))return fallback;
  const ends=[d.upper,d.lower];
  const signs=ends.map((j,i)=>Math.sign(lineTilt(d.bodies[j].corners[2*i],d.bodies[j].corners[2*i+1])));
  if(signs[0]*signs[1]!==-1)return fallback;
  const regions=ends.map(()=>({weight:0,sum:0}));
  let weight=0,sum=0;
  for(const [j,body] of d.bodies.entries()){
    for(const index of [0,2] as const){
      const edge=discDirection(image,body,index);
      if(!edge)continue;
      const w=Math.min(1,(edge.score-6)/12)*Math.min(1,Math.max(0,(Math.abs(edge.tilt)-6)/16));
      const direction=Math.sign(edge.tilt);
      const change=w*direction*edge.delta;
      weight+=w;
      sum+=change;
      ends.forEach((i,k)=>{
        if(Math.abs(i-j)>1||direction!==signs[k])return;
        regions[k].sum+=change;
        regions[k].weight+=w;
      });
    }
  }
  if(weight<5||sum/weight<.3||regions.some(r=>r.weight<1||r.sum/r.weight<.1))return fallback;
  const local=(regions[0].sum+regions[1].sum)/(regions[0].weight+regions[1].weight);
  if(local<.5)return fallback;
  const cap=Math.min(rescue?3:2,sum/weight,local);
  const angles=regions.map((r,k)=>signs[k]*Math.min(cap,r.sum/r.weight));
  const revised=adjust(d,image,angles,true);
  if(revised.angle<=d.angle)return fallback;
  return rescue?{...revised,axisRescue:true}:revised;
}
