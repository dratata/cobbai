import {describe,it,expect} from 'vitest';
import {adjacentPairs,axisCandidate,assessRuns,assessViews,assessExtended,calibrateDirections,decodeBodies,endPoints,initialReview,needsExtraViews,selectPair,type Body} from '@/lib/localCobb';
import {manualCobb} from '@/lib/manualMeasurement';
import {localReview} from '@/components/LocalCobb';

function run(offset=0,upper=-10,lower=20){
  return Array.from({length:17},(_,i)=>{
    const degrees=i===3?upper:i===12?lower:0;
    const center=44+i*26,dy=15*Math.tan(degrees*Math.PI/180);
    const corners=[-7,7].flatMap(y=>[
      {x:113+offset,y:center+y-dy},{x:143+offset,y:center+y+dy},
    ]);
    return {corners,score:.85};
  });
}

function combineRuns(runs:Body[][],height:number){
  const result=assessRuns(runs,height);
  return result.status==='ready'?result.detection:null;
}

describe('on-device Cobb measurement',()=>{
  it('previews a single adjacent level using the same geometry as the editor',()=>{
    const d=combineRuns(Array(4).fill(run()),512)!;
    const rows=adjacentPairs(d);
    expect(rows).toHaveLength(4);
    for(const row of rows){
      expect(Math.abs(row.upper-d.upper)+Math.abs(row.lower-d.lower)).toBe(1);
      expect(row.angle).toBe(manualCobb(endPoints(d.bodies,row.upper,row.lower)));
      expect(row.angle).toBeLessThanOrEqual(25);
      expect(row.change).toBe(row.angle-30);
    }
    expect(d).toMatchObject({angle:30,upper:3,lower:12});
    expect(adjacentPairs({...d,upper:0,lower:1})).toHaveLength(1);
    const extreme={...d,upper:2,bodies:run(0,-55,40)};
    expect(adjacentPairs(extreme).some(r=>r.upper===3)).toBe(false);
    expect(selectPair(extreme,3,12)).toBe(extreme);
  });
  it('retains the short-chain warning after changing the selection',()=>{
    const d={bodies:run().slice(0,13),upper:3,lower:12,angle:30,spread:10.2};
    expect(localReview(d)).toBe('sparse');
    expect(localReview(selectPair(d,2,12))).toBe('sparse');
    expect(localReview({...d,spread:3})).toBeUndefined();
  });
  it('maps padded and mirrored landmarks back into the same source coordinates',()=>{
    const frame={x:20,y:30,width:200,height:300,flip:false};
    const scores=new Float32Array(17),marks=new Float32Array(136);
    scores[0]=.8;
    marks.set([64,128,96,128,64,144,96,144]);
    const expected=decodeBodies(marks,scores,frame);
    expect(expected[0].corners).toEqual([{x:70,y:80},{x:95,y:80},{x:70,y:92.5},{x:95,y:92.5}]);
    marks.set([160,128,192,128,160,144,192,144]);
    expect(decodeBodies(marks,scores,{...frame,flip:true})).toEqual(expected);
    marks[1]=12;
    expect(decodeBodies(marks,scores,frame)).toEqual([]);
    expect(()=>decodeBodies(marks.slice(1),scores,frame)).toThrow();
  });
  it('matches by position despite a missing body and agrees with the manual editor',()=>{
    const partial=run(1);
    partial.splice(2,1);
    const result=combineRuns([run(),run(-1),partial,run()],512)!;
    expect(result).toMatchObject({upper:3,lower:12,angle:30,spread:0});
    expect(result.bodies).toHaveLength(17);
    expect(manualCobb(endPoints(result.bodies,3,12))).toBe(result.angle);
    const changed=selectPair(result,3,10);
    expect(changed).toMatchObject({angle:10,spread:null});
    expect(selectPair(result,12,3)).toBe(result);
    expect(selectPair(result,3,17)).toBe(result);
    expect(selectPair(result,3,12)).toBe(result);
  });
  it('distinguishes parallel plates from a missing measurement',()=>{
    expect(combineRuns(Array.from({length:4},()=>run(0,0,0)),512)?.angle).toBe(0);
    expect(combineRuns([[],[],[],[]],512)).toBeNull();
  });
  it('keeps the initial steep warning below the image scan threshold and when changing endpoints',()=>{
    const base=combineRuns(Array(4).fill(run(0,-20,20)),512)!;
    expect(localReview(base)).toBe('steep');
    expect(localReview({...base,angle:39.9})).toBeUndefined();
    expect(localReview({...base,angle:39.9,beforeCalibration:40})).toBe('steep');
    expect(localReview(selectPair(base,3,10))).toBe('steep');
    expect(localReview({...base,reviewAxis:true})).toBe('axis');
  });
  it('keeps the low-angle estimate on the displayed plates and within the observed range',()=>{
    const views=[run(0,-8,10),run(0,-10,12),run(0,-9,11),run(0,-9,11)];
    const result=assessViews(views,512,[run(0,-9,11),run(0,-9,11)]);
    if(result.status!=='ready')throw new Error('Missing low-angle estimate');
    const {bodies,angle,upper,lower}=result.detection;
    expect([upper,lower]).toEqual([3,12]);
    expect(angle).toBeGreaterThanOrEqual(18);
    expect(angle).toBeLessThanOrEqual(22);
    expect(angle).toBe(manualCobb(endPoints(bodies,upper,lower)));
    expect(assessViews(Array(4).fill(run(0,0,0)),512,Array(2).fill(run(0,0,0))))
      .toMatchObject({status:'ready',detection:{angle:0}});
  });
  it('requires two additional views for removing an isolated outlier',()=>{
    const views=[run(0,4,20),run(),run(),run()];
    expect(assessViews(views,512,[run()])).toEqual({status:'unstable'});
    const result=assessViews(views,512,[run(),run()]);
    expect(result).toMatchObject({status:'ready',detection:{angle:30,recovered:'outlier',spread:0}});
    expect(assessViews(views,512,[run(0,4,20),run()])).toEqual({status:'unstable'});
    expect(assessViews([run(0,14,20),run(),run(),run()],512,[run(),run()])).toEqual({status:'unstable'});
  });
  it('bounds the signed correction, retains the original and measures the displayed marks',()=>{
    const views=[run(0,-4,5),run(0,-8,9),...Array.from({length:4},()=>run(0,-6,7))];
    const original=combineRuns(views,512)!;
    const initial=JSON.stringify(original);
    const revised=calibrateDirections(original,views);
    expect(JSON.stringify(original)).toBe(initial);
    expect(revised.beforeCalibration).toBe(original.angle);
    expect(revised.angle).toBeLessThan(original.angle);
    expect(revised.angle).toBeGreaterThanOrEqual(original.angle-2);
    expect(manualCobb(endPoints(revised.bodies,revised.upper,revised.lower))).toBe(revised.angle);
    expect(calibrateDirections(revised,views)).toBe(revised);
    expect(selectPair(revised,2,11).beforeCalibration).toBeUndefined();
    expect(calibrateDirections(original,views.slice(0,4))).toBe(original);
    for(const change of [{spread:null},{spread:11},{beforeEdge:64},{reviewAxis:true}]){
      const skip={...original,...change};
      expect(calibrateDirections(skip,views)).toBe(skip);
    }
  });
  it('does not move identical observations, including horizontal or steep plates',()=>{
    for(const angle of [0,9,15,20]){
      const views=Array(6).fill(run(0,-angle,angle));
      const original=combineRuns(views,512)!;
      expect(calibrateDirections(original,views)).toBe(original);
    }
  });
  it('requires a real gap repair and checks both new views in the eight-view pass',()=>{
    const partial=run();
    partial.splice(10,2);
    const input=[partial,partial,run(),run()];
    const extra=[partial,run()];
    const failed=assessViews(input,512,extra);
    expect(failed.status).toBe('geometry');
    expect(assessExtended(input,512,extra,[partial,partial],failed)).toBe(failed);
    const missing=run();
    missing.splice(3,1);
    expect(assessExtended(input,512,extra,[missing,run()],failed)).toBe(failed);
    expect(assessExtended(input,512,extra,[run(),run()],failed))
      .toMatchObject({status:'ready',detection:{angle:30,recovered:'extended'}});
    const skewed=Array(4).fill(run(0,-42,48));
    expect(assessExtended(skewed,512,extra,[run(),run()],failed)).toBe(failed);
  });
  it('flags a range crossing 25 degrees but keeps exactly 25 on the lower side',()=>{
    const exact=run(0,-10,15);
    expect(assessRuns(Array(4).fill(exact),512)).toMatchObject({detection:{angle:25,crosses25:false}});
    const mixed=assessRuns([exact,exact,run(0,-11,15),run(0,-9,15)],512);
    expect(mixed).toMatchObject({detection:{crosses25:true}});
    if(mixed.status==='ready')expect(selectPair(mixed.detection,2,12).crosses25).toBe(true);
  });
  it('requires positional evidence to fill a gap and does not retry distorted bodies',()=>{
    const partial=run();
    partial.splice(10,2);
    const views=[partial,partial,run(),run()];
    expect(initialReview(views,512)).toMatchObject({result:{status:'geometry'},retry:true});
    expect(assessViews(views,512,[partial,run()])).toEqual({status:'geometry'});
    expect(assessViews(views,512,[run(),run()])).toMatchObject({
      status:'ready',detection:{angle:30,recovered:'gap'},
    });
    const distorted=Array(4).fill(run(0,-48,48));
    expect(initialReview(distorted,512).retry).toBe(false);
    expect(assessViews(distorted,512,[run(),run()])).toEqual({status:'geometry'});
  });
  it('rejects a reproducible but distorted spine even with identical predictions',()=>{
    const distorted=run(0,-32,36);
    for(const body of distorted){
      body.corners.forEach((p,i)=>{p.x+=(i%2?5:-5)+(i>=2?2:0);});
    }
    const result=assessRuns(Array(4).fill(distorted),512);
    expect(result).toEqual({status:'geometry'});
    expect(needsExtraViews(result)).toBe(false);
  });
  it('checks each endplate even when both rotate together and the Cobb angle stays constant',()=>{
    const runs=[run(0,-17,13),run(0,-3,27),run(),run()];
    for(const bodies of runs)expect(manualCobb(endPoints(bodies,3,12))).toBe(30);
    const result=assessRuns(runs,512);
    expect(result).toEqual({status:'unstable'});
    expect(needsExtraViews(result)).toBe(true);
    expect(assessRuns([...runs,run(),run()],512)).toEqual({status:'unstable'});
    expect(assessViews(runs,512,[run(),run()])).toEqual({status:'unstable'});
  });
  it('does not fold an obtuse outlier into an apparently stable acute angle',()=>{
    expect(assessRuns([run(0,-42,45),run(0,-42,45),run(0,-42,45),run(0,-46,46)],512))
      .toEqual({status:'geometry'});
  });
  it('rejects an abrupt gap at an end vertebra',()=>{
    const bodies=run();
    for(const b of bodies.slice(12))for(const p of b.corners)p.y+=30;
    expect(assessRuns(Array(4).fill(bodies),512)).toEqual({status:'geometry'});
  });
  it('withholds a result when a sharp turn spans missing bodies inside the curve',()=>{
    const bodies=run(0,-23,23).slice(0,16);
    bodies[7]=run(0,-19,0)[3];
    bodies[8]=run(0,0,19)[12];
    for(const p of bodies[7].corners)p.y+=4*26;
    for(const p of bodies[8].corners)p.y-=4*26;
    expect(assessRuns(Array(4).fill(bodies),512).status).toBe('ready');
    for(const b of bodies.slice(8))for(const p of b.corners)p.y+=50;
    expect(assessRuns(Array(4).fill(bodies),512)).toEqual({status:'geometry'});
  });
  it('limits refinement to observed directions and uses exactly the displayed endpoints',()=>{
    const result=combineRuns([run(0,-12,18),run(0,-8,22),run(),run()],512)!;
    const points=endPoints(result.bodies,result.upper,result.lower);
    expect(result.angle).toBeLessThan(30);
    expect(result.angle).toBeGreaterThanOrEqual(26);
    expect(manualCobb(points)).toBe(result.angle);
    expect((points[0].x+points[1].x)/2).toBeCloseTo(128);
    expect((points[2].y+points[3].y)/2).toBeCloseTo(44+12*26+7);
  });
  it('uses only wide views supporting both accepted plates and keeps corrections bounded',()=>{
    const views=[run(0,-12,18),run(0,-8,22),run(),run()];
    const base=assessRuns(views,512);
    expect(needsExtraViews(base)).toBe(true);
    const missing=run(0,-14,24);
    missing.splice(12,1);
    expect(assessRuns(views,512,[missing,run(0,-25,24),run(0,-14,35)])).toEqual(base);
    const refined=assessRuns(views,512,[run(0,-14,24),run(0,-14,24)]);
    if(base.status!=='ready'||refined.status!=='ready')throw new Error('Missing measurement');
    const {bodies,upper,lower,angle}=refined.detection;
    expect([upper,lower]).toEqual([3,12]);
    expect(angle).toBeGreaterThan(base.detection.angle);
    expect(angle).toBeLessThanOrEqual(34);
    expect(angle).toBe(manualCobb(endPoints(bodies,upper,lower)));
    expect(bodies[4]).toEqual(base.detection.bodies[4]);
    expect(assessRuns([[],[],[],[]],512,views)).toEqual({status:'weak'});
  });
  it('retains the angle and selected levels under lateral reflection',()=>{
    const views=[run(0,-12,18),run(1,-8,22),run(),run()];
    const mirror=(view:Body[])=>view.map(({score,corners})=>({score,
      corners:corners.map((_,i)=>({x:256-corners[i^1].x,y:corners[i^1].y})),
    }));
    const original=combineRuns(views,512)!;
    expect(combineRuns(views.map(mirror),512)).toMatchObject({
      upper:original.upper,lower:original.lower,angle:original.angle,spread:original.spread,
    });
  });
  it('flags steep curves with conflicting axes and skips the auxiliary correction',()=>{
    const bodies=run(0,-30,30);
    for(const [i,axis] of [[3,-35],[12,35]]){
      for(const p of bodies[i].corners.slice(2))p.x-=14*Math.tan(axis*Math.PI/180);
    }
    const views=Array(4).fill(bodies);
    const result=assessRuns(views,512);
    expect(result).toMatchObject({status:'ready',detection:{reviewAxis:true,angle:60}});
    expect(needsExtraViews(result)).toBe(false);
    expect(assessRuns(views,512,[run(0,-34,34)])).toEqual(result);
  });
  it('withholds steep readings when axis skew and large view variation coincide',()=>{
    const steep=(angle:number)=>{
      const bodies=run(0,-angle,angle);
      for(const [i,axis] of [[3,-41],[12,41]]){
        for(const p of bodies[i].corners.slice(2))p.x-=14*Math.tan(axis*Math.PI/180);
      }
      return bodies;
    };
    expect(assessRuns(Array(4).fill(steep(36)),512).status).toBe('ready');
    expect(assessRuns([steep(34),steep(36),steep(36),steep(38)],512)).toEqual({status:'geometry'});
    expect(axisCandidate([steep(34),steep(36),steep(36),steep(38)],512,[steep(36),steep(36)])).toBeUndefined();
    expect(axisCandidate(Array(4).fill(steep(34)),512,[steep(34),steep(34)])).toMatchObject({reviewAxis:true});
    expect(axisCandidate(Array(4).fill(steep(34)),512,[steep(34),[]])).toBeUndefined();
  });
  it('withholds steep turns over gaps smaller than two vertebral widths',()=>{
    const bodies=run(0,-30,30);
    for(const [i,axis] of [[3,-30],[12,30]]){
      for(const p of bodies[i].corners.slice(2))p.x-=14*Math.tan(axis*Math.PI/180);
    }
    bodies[7]=run(0,-19,0)[3];
    bodies[8]=run(0,0,19)[12];
    for(const p of bodies[7].corners)p.y+=4*26;
    for(const p of bodies[8].corners)p.y-=4*26;
    expect(assessRuns(Array(4).fill(bodies),512).status).toBe('ready');
    for(const b of bodies.slice(8))for(const p of b.corners)p.y+=20;
    expect(assessRuns(Array(4).fill(bodies),512)).toEqual({status:'geometry'});
  });
  it('requires a fourth agreeing observation when two wider crops are added',()=>{
    const partial=run();
    partial.splice(3,1);
    expect(assessRuns([run(),run(),run(),partial,partial,partial],512).status).toBe('unstable');
    expect(assessRuns([run(),run(),run(),partial,partial,run()],512).status).toBe('ready');
  });
  it('withholds angles with insufficient, unstable or unsupported landmarks',()=>{
    expect(combineRuns([run(),run(),[],[]],512)).toBeNull();
    expect(combineRuns(Array.from({length:4},()=>run().slice(0,10)),512)).toBeNull();
    expect(combineRuns([run(),run(),run(0,-10,10),run(0,-10,30)],512)).toBeNull();
    expect(combineRuns(Array.from({length:4},()=>run(0,-48,48)),512)).toBeNull();
    expect(combineRuns(Array.from({length:4},()=>run().map(v=>({...v,score:.51}))),512)).toBeNull();
  });
});
