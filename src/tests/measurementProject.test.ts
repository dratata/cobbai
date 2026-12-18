import { describe,it,expect } from 'vitest';
import { parseMeasurementProject,serializeMeasurementProject,validateMeasurementProject,type MeasurementProject } from '@/lib/measurementProject';
import { completeManualMeasurements,emptyManualWorkspace,validateManualWorkspace } from '@/lib/manualWorkspace';

const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const project=():MeasurementProject=>({format:'cobbai-manual-project',version:1,
  image:{base64:png,mimeType:'image/png',naturalWidth:1,naturalHeight:1},workspace:emptyManualWorkspace(),
  patient:{code:'P-001',date:'2026-01-01',age:'15',gender:'female'},adjustments:{brightness:0,contrast:100,inverted:false},notes:'Türkçe العربية'});

describe('portable manual project',()=>{
  it('preserves the origin of reviewed on-device landmarks',()=>{
    const p=project();
    p.workspace.measurements[0].origin='local';
    expect(parseMeasurementProject(serializeMeasurementProject(p))).toEqual(p);
  });
  it.each(['steep','axis','outlier','gap','boundary','extended','sparse'] as const)('keeps local %s warnings and rejects unrecognised review codes',(code)=>{
    const p=project();
    const m=p.workspace.measurements[0];
    m.localReview=code;
    expect(()=>validateMeasurementProject(p)).toThrow();
    m.origin='local';
    expect(parseMeasurementProject(serializeMeasurementProject(p))).toEqual(p);
    Object.assign(m,{localReview:'unknown'});
    expect(()=>validateMeasurementProject(p)).toThrow();
  });
  it('round-trips complete metadata, settings, names and partial drawings without inventing a result',()=>{
    const value=project();value.adjustments.inverted=true;value.workspace.measurements[0].label='T5–T12';
    value.workspace.measurements[0].points=[{x:.1,y:.2},{x:.9,y:.5}];
    expect(parseMeasurementProject(serializeMeasurementProject(value))).toEqual(value);
    expect(completeManualMeasurements(value.workspace)).toEqual([]);
  });
  it.each([
    (p:MeasurementProject)=>{p.version=2 as 1;},
    (p:MeasurementProject)=>{p.patient.date='2026-02-30';},
    (p:MeasurementProject)=>{p.patient.age='NaN';},
    (p:MeasurementProject)=>{p.patient.gender='invalid';},
    (p:MeasurementProject)=>{p.adjustments.brightness=Infinity;},
    (p:MeasurementProject)=>{p.adjustments.contrast=201;},
    (p:MeasurementProject)=>{p.workspace.activeId='missing';},
    (p:MeasurementProject)=>{p.workspace.measurements[0].points=[{x:2,y:0}];},
    (p:MeasurementProject)=>{p.image.base64='iVBORw0KGgo=';},
    (p:MeasurementProject)=>{p.image.naturalWidth=4096;},
    (p:MeasurementProject)=>{p.image.mimeType='image/jpeg';},
  ])('rejects unsupported/corrupt project fields before any store update (%#)',change=>{
    const p=project();change(p);expect(()=>validateMeasurementProject(p)).toThrow();
  });
  it('rejects an image claiming bounded dimensions while its PNG header declares a huge raster',()=>{
    const p=project(),bytes=Uint8Array.from(atob(png),c=>c.charCodeAt(0));
    new DataView(bytes.buffer).setUint32(16,100_000);p.image.base64=btoa(String.fromCharCode(...bytes));
    expect(()=>validateMeasurementProject(p)).toThrow();
  });
  it('checks JPEG SOF dimensions and segment bounds before decoding',()=>{
    const p=project();p.image.mimeType='image/jpeg';
    const jpeg=[0xff,0xd8,0xff,0xe0,0,4,0,0,0xff,0xc0,0,8,8,0,1,0,1,1,0xff,0xd9];
    p.image.base64=btoa(String.fromCharCode(...jpeg));expect(validateMeasurementProject(p).image.naturalWidth).toBe(1);
    jpeg[16]=2;p.image.base64=btoa(String.fromCharCode(...jpeg));expect(()=>validateMeasurementProject(p)).toThrow();
    jpeg[5]=255;p.image.base64=btoa(String.fromCharCode(...jpeg));expect(()=>validateMeasurementProject(p)).toThrow();
  });
  it('rejects over-sized documents and invalid JSON',()=>{
    expect(()=>parseMeasurementProject(' '.repeat(8_000_001))).toThrow();expect(()=>parseMeasurementProject('{')).toThrow();
  });
});

describe('multiple manual Cobb measurements',()=>{
  const points=[{x:0,y:0},{x:20,y:0},{x:0,y:20},{x:20,y:20}];
  it('recomputes real zero angles and skips incomplete or degenerate lines',()=>{
    const workspace={activeId:'one',measurements:[{id:'one',label:'T5–T12',points},
      {id:'two',label:'Incomplete',points:points.slice(0,3)},
      {id:'three',label:'Degenerate',points:[points[0],points[0],...points.slice(2)]}]};
    expect(completeManualMeasurements(workspace)).toEqual([{...workspace.measurements[0],angle:0}]);
  });
  it('rejects duplicate names/ids, out-of-bounds points and excessive measurements',()=>{
    const w=emptyManualWorkspace();w.measurements.push({...w.measurements[0]});
    expect(()=>validateManualWorkspace(w,100,100)).toThrow();
    w.measurements[1]={id:'second',label:'Cobb 1',points:[]};expect(()=>validateManualWorkspace(w,100,100)).toThrow();
    w.measurements=Array.from({length:7},(_,i)=>({id:`cobb-${i}`,label:`Cobb ${i}`,points:[]}));
    expect(()=>validateManualWorkspace(w,100,100)).toThrow();
  });
});
