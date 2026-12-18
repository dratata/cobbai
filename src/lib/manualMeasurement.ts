import { calculateCobbAngle, type Point } from './spineMath';

export interface PointHistory { past: Point[][]; present: Point[]; future: Point[][] }
export type PointAction = { type:'commit'; points:Point[] } | { type:'undo' } | { type:'redo' };
export const emptyPointHistory: PointHistory = { past:[], present:[], future:[] };

export function pointHistoryReducer(state: PointHistory, action: PointAction): PointHistory {
  if (action.type === 'undo') {
    if (!state.past.length) return state;
    return { past:state.past.slice(0,-1), present:state.past[state.past.length-1], future:[state.present,...state.future] };
  }
  if (action.type === 'redo') {
    if (!state.future.length) return state;
    return { past:[...state.past,state.present], present:state.future[0], future:state.future.slice(1) };
  }
  if (JSON.stringify(state.present) === JSON.stringify(action.points)) return state;
  return { past:[...state.past,state.present].slice(-50), present:action.points.map(p => ({...p})), future:[] };
}

export function manualCobb(points: Point[]): number | null {
  if (points.length !== 4 || points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x<0 || p.y<0)) return null;
  if (points.some((p,i)=>points.slice(0,i).some(q=>p.x===q.x&&p.y===q.y))) return null;
  if (points[0].y+points[1].y>=points[2].y+points[3].y)return null;
  if (Math.hypot(points[1].x-points[0].x, points[1].y-points[0].y) < 1
    || Math.hypot(points[3].x-points[2].x, points[3].y-points[2].y) < 1) return null;
  return calculateCobbAngle(points[0],points[1],points[2],points[3]);
}

/** Maximum angular change from moving one endpoint by at most one image pixel.
 * Tangents from the fixed endpoint to a radius-one circle bound the rotation.
 * Near 0° or 90° the acute-angle convention caps the possible change. */
export function pixelSensitivity(points:Point[]):number|null {
  const angle=manualCobb(points);
  if(angle===null)return null;
  const length=(i:number)=>Math.hypot(points[i].x-points[i+1].x,points[i].y-points[i+1].y);
  const rotation=Math.asin(1/Math.min(length(0),length(2)))*180/Math.PI;
  return Math.ceil(Math.min(rotation,Math.max(angle,90-angle))*10)/10;
}
