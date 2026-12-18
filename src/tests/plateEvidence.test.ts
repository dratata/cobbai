import { describe,expect,it } from 'vitest';
import { corroboratePeak,lineTilt,refineFromImage,rotateLine } from '@/lib/plateEvidence';
import { endPoints,selectPair,type Detection } from '@/lib/localCobb';
import { manualCobb } from '@/lib/manualMeasurement';

function fixture(){
  const bodies=[60,140,220,340,420,500].map((y,i)=>{
    const angle=i<3?-36:36;
    const corners=[-16,16].flatMap(offset=>
      rotateLine({x:90,y:y+offset},{x:150,y:y+offset},angle,240,560)!);
    return {score:.9,corners};
  });
  const detection:Detection={bodies,angle:72,upper:1,lower:4,spread:3};
  const image={width:240,height:560,data:new Uint8ClampedArray(240*560*4).fill(255)};
  // Dark parallel bands on a uniform background, with known line directions.
  function drawBands(upper:boolean,angle=29){
    const slope=Math.tan((upper?-angle:angle)*Math.PI/180);
    for(const body of upper?bodies.slice(0,3):bodies.slice(3)){
      for(const i of [0,2]){
        const mid=(body.corners[i].y+body.corners[i+1].y)/2;
        for(let x=80;x<=160;x++){
          const y=Math.round(mid+(x-120)*slope);
          for(let j=y-1;j<=y+1;j++){
            const k=(j*image.width+x)*4;
            image.data.fill(30,k,k+3);
          }
        }
      }
    }
  }
  return {image,detection,drawBands};
}

describe('image-based plate review',()=>{
  it('requires image evidence at both ends before releasing an axis candidate',()=>{
    const image={width:160,height:680,data:new Uint8ClampedArray(160*680*4).fill(255)};
    const bodies=Array.from({length:15},(_,i)=>{
      const y=30+44*i;
      const corners=[-10,10].flatMap(offset=>
        rotateLine({x:64,y:y+offset},{x:96,y:y+offset},i<7?-28:28,160,680)!);
      return {corners,score:.9};
    });
    const d={bodies,upper:3,lower:11,angle:56,spread:3};
    expect(corroboratePeak(d,image,true)).toBeUndefined();
    expect(corroboratePeak(d,image)).toBe(d);
    for(let i=0;i<15;i++){
      if(i===7)expect(corroboratePeak(d,image,true)).toBeUndefined();
      for(const offset of [-10,10])for(let x=60;x<=100;x++){
        const y=Math.round(30+44*i+offset+(x-80)*Math.tan((i<7?-33:33)*Math.PI/180));
        const pixel=(x+160*y)*4;
        image.data.fill(25,pixel,pixel+3);
      }
    }
    const revised=corroboratePeak(d,image,true)!;
    expect(revised).toMatchObject({reviewAxis:true,axisRescue:true,beforeEdge:56});
    expect(revised.angle).toBeGreaterThan(56);
    expect(revised.angle).toBeLessThanOrEqual(62);
    expect(revised.angle).toBe(manualCobb(endPoints(revised.bodies,3,11)));
    expect(corroboratePeak(revised,image)).toBe(revised);
    expect(corroboratePeak(d,image)!.angle).toBeLessThanOrEqual(60);
    expect(corroboratePeak({...d,angle:25},image,true)).toBeUndefined();
    expect(corroboratePeak({...d,spread:11},image,true)).toBeUndefined();
  });
  it('reviews a flattened local peak below 60 only with corroborating geometry',()=>{
    const {image,detection}=fixture();
    const {bodies}=detection;
    for(const i of [0,1,2]){
      const cx=120+(i-1)*52,cy=60+i*80;
      bodies[i].corners=[-12,12].flatMap(y=>rotateLine(
        {x:cx+y*.75-30,y:cy+y},{x:cx+y*.75+30,y:cy+y},-28,240,560)!);
    }
    bodies[4].corners=[-12,12].flatMap(y=>rotateLine({x:90,y:420+y},{x:150,y:420+y},30,240,560)!);
    detection.angle=58;
    expect(refineFromImage(detection,image)).toBe(detection);
    for(let x=70;x<160;x++){
      const mid=Math.round(128-(x-111)*Math.tan(35*Math.PI/180));
      for(let y=mid-1;y<=mid+1;y++){
        const pixel=4*(y*image.width+x);
        image.data.fill(30,pixel,pixel+3);
      }
    }
    const result=refineFromImage(detection,image);
    expect(result.beforeEdge).toBe(58);
    expect(result.reviewAxis).toBe(true);
    expect(result.angle).toBeGreaterThan(60);
    expect(result.angle).toBeLessThanOrEqual(63);
    expect(result.angle).toBe(manualCobb(endPoints(result.bodies,1,4)));
    expect(refineFromImage(result,image)).toBe(result);
    expect(refineFromImage({...detection,spread:10},image).angle).toBe(58);
  });
  it('leaves blank images and unilateral evidence unchanged',()=>{
    const {image,detection,drawBands}=fixture();
    expect(refineFromImage(detection,image)).toBe(detection);
    drawBands(true);
    expect(refineFromImage(detection,image)).toBe(detection);
  });
  it('requires bilateral evidence and derives the displayed angle from the adjusted marks',()=>{
    const {image,detection,drawBands}=fixture();
    drawBands(true);
    drawBands(false);
    const result=refineFromImage(detection,image);
    expect(result.beforeEdge).toBe(72);
    expect(result.angle).toBeLessThan(70);
    expect(result.angle).toBeGreaterThanOrEqual(60.3);
    expect(manualCobb(endPoints(result.bodies,1,4))).toBe(result.angle);
    expect(manualCobb(endPoints(detection.bodies,1,4))).toBe(72);
    expect(selectPair(result,0,4).beforeEdge).toBeUndefined();
    const custom={...detection,spread:null};
    expect(refineFromImage(custom,image)).toBe(custom);
  });
  it('preserves length, midpoint and endpoint ordering during fine rotation',()=>{
    const a={x:80,y:40},b={x:20,y:40};
    const [c,d]=rotateLine(a,b,.1,100,100)!;
    expect(lineTilt(c,d)).toBeCloseTo(.1,8);
    expect(c.x+d.x).toBeCloseTo(100);
    expect(c.y+d.y).toBeCloseTo(80);
    expect(Math.hypot(d.x-c.x,d.y-c.y)).toBeCloseTo(60);
    expect(rotateLine({x:0,y:0},{x:20,y:0},1,100,100)).toBeNull();
  });
  it('checks an asymmetric correction against both margins without clearing the axis alert',()=>{
    const {image,detection,drawBands}=fixture();
    const flagged={...detection,reviewAxis:true};
    drawBands(true,35);
    drawBands(false,31);
    const revised=refineFromImage(flagged,image);
    expect(revised.reviewAxis).toBe(true);
    expect(revised.beforeEdge).toBe(72);
    // Integer pixel bands and a one-degree search grid can move the peak by a step.
    const [a,b,c,d]=endPoints(revised.bodies,1,4);
    expect(Math.abs(lineTilt(a,b)+35)).toBeLessThanOrEqual(1);
    expect(Math.abs(lineTilt(c,d)-31)).toBeLessThanOrEqual(1);
    expect(Math.abs(revised.angle-66)).toBeLessThanOrEqual(1);
    expect(revised.angle).toBe(manualCobb(endPoints(revised.bodies,1,4)));
    expect(refineFromImage({...flagged,angle:25},image).angle).toBe(25);
  });
});
