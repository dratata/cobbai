import type { Point } from './spineMath';
import { manualCobb } from './manualMeasurement';

export const MAX_MANUAL_MEASUREMENTS=6;
export interface ManualMeasurement {
  id:string; label:string; points:Point[]; origin?:'local';
  localReview?:'axis'|'steep'|'gap'|'outlier'|'boundary'|'extended'|'sparse';
}
export interface ManualWorkspace { activeId:string; measurements:ManualMeasurement[] }
export function emptyManualWorkspace():ManualWorkspace {
  return {activeId:'cobb-1',measurements:[{id:'cobb-1',label:'Cobb 1',points:[]}]};
}
export function completeManualMeasurements(workspace:ManualWorkspace) {
  return workspace.measurements.flatMap(measurement=>{
    const angle=manualCobb(measurement.points);
    return angle===null?[]:[{...measurement,angle}];
  });
}
export function validateManualWorkspace(raw:unknown,width:number,height:number):ManualWorkspace {
  if(!raw||typeof raw!=='object')throw new Error('invalid-project');
  const data=raw as Record<string,unknown>;
  if(!Array.isArray(data.measurements)||data.measurements.length<1||data.measurements.length>MAX_MANUAL_MEASUREMENTS)throw new Error('invalid-project');
  const measurements=data.measurements.map(value=>{
    if(!value||typeof value!=='object')throw new Error('invalid-project');
    const m=value as Record<string,unknown>;
    if(typeof m.id!=='string'||!/^[\w-]{1,80}$/.test(m.id)||typeof m.label!=='string'||!m.label.trim()||m.label.length>80||!Array.isArray(m.points)||m.points.length>4)throw new Error('invalid-project');
    const points=m.points.map(value=>{
      if(!value||typeof value!=='object')throw new Error('invalid-project');
      const p=value as Record<string,unknown>;
      if(typeof p.x!=='number'||typeof p.y!=='number'||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>width||p.y<0||p.y>height)throw new Error('invalid-project');
      return {x:p.x,y:p.y};
    });
    if(m.origin!==undefined&&m.origin!=='local')throw new Error('invalid-project');
    const result:ManualMeasurement={id:m.id,label:m.label.trim(),points};
    if(m.origin==='local')result.origin='local';
    if(m.localReview!==undefined){
      if(m.origin!=='local'||(m.localReview!=='axis'&&m.localReview!=='steep'&&
          m.localReview!=='outlier'&&m.localReview!=='gap'&&m.localReview!=='boundary'&&
          m.localReview!=='extended'&&m.localReview!=='sparse'))throw new Error('invalid-project');
      result.localReview=m.localReview;
    }
    return result;
  });
  if(new Set(measurements.map(m=>m.id)).size!==measurements.length||new Set(measurements.map(m=>m.label)).size!==measurements.length||typeof data.activeId!=='string'||!measurements.some(m=>m.id===data.activeId))throw new Error('invalid-project');
  return {activeId:data.activeId,measurements};
}
