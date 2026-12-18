import { describe,it,expect } from 'vitest';
import { emptyPointHistory,manualCobb,pixelSensitivity,pointHistoryReducer } from '@/lib/manualMeasurement';

describe('manual measurement editing',()=>{
  const points=[{x:10,y:20},{x:80,y:20},{x:10,y:80},{x:80,y:110}];
  it('excludes duplicate or reversed endplates and estimates single-pixel sensitivity',()=>{
    expect(manualCobb([...points.slice(2),...points.slice(0,2)])).toBeNull();
    expect(manualCobb([...points.slice(0,2),...points.slice(0,2)])).toBeNull();
    expect(pixelSensitivity(points)).toBe(.9);
    expect(pixelSensitivity(points.map(p=>({x:10*p.x,y:10*p.y})))).toBe(.1);
  });
  it('undoes and redoes a completed four-point measurement',()=>{
    const full=pointHistoryReducer(emptyPointHistory,{type:'commit',points});
    const undone=pointHistoryReducer(full,{type:'undo'});
    expect(undone.present).toEqual([]);
    expect(pointHistoryReducer(undone,{type:'redo'}).present).toEqual(points);
  });
  it('keeps reset undoable and discards redo after a new edit',()=>{
    const full=pointHistoryReducer(emptyPointHistory,{type:'commit',points});
    const reset=pointHistoryReducer(full,{type:'commit',points:[]});
    expect(pointHistoryReducer(reset,{type:'undo'}).present).toEqual(points);
    const edited=pointHistoryReducer(pointHistoryReducer(full,{type:'undo'}),{type:'commit',points:points.slice(0,1)});
    expect(edited.future).toEqual([]);
  });
  it('does not create history for an unchanged point array',()=>{
    expect(pointHistoryReducer(emptyPointHistory,{type:'commit',points:[]})).toBe(emptyPointHistory);
  });
  it('does not report a fabricated zero angle for degenerate lines',()=>{
    expect(manualCobb([{x:1,y:1},{x:1,y:1},{x:5,y:5},{x:8,y:8}])).toBeNull();
    expect(manualCobb([points[0],points[1],points[0],points[3]])).toBeNull();
    expect(manualCobb(points.slice(0,3))).toBeNull();
    expect(manualCobb([{x:NaN,y:1},...points.slice(1)])).toBeNull();
  });
  it('accepts a real zero-degree angle between distinct parallel lines',()=>{
    expect(manualCobb([{x:0,y:0},{x:10,y:0},{x:0,y:20},{x:10,y:20}])).toBe(0);
  });
  it('recomputes the angle after adjusting a point',()=>{
    expect(manualCobb(points)).toBeGreaterThan(20);
    expect(manualCobb(points.map((p,i)=>i===3?{...p,y:80}:p))).toBe(0);
  });
});
