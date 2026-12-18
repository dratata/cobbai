/**
 * spineMath.ts — Local deterministic spine measurement engine
 * Zero API cost. Used by AdvancedManualTool for offline Cobb measurement.
 */

import { cobbAngleFromLines } from './lineGeometry';

export interface Point { x: number; y: number; }

/**
 * Calculate Cobb angle from 4 points defining 2 endplate lines.
 * p1-p2: upper endplate line (left to right)
 * p3-p4: lower endplate line (left to right)
 * Returns angle in degrees [0, 90].
 */
export function calculateCobbAngle(p1: Point, p2: Point, p3: Point, p4: Point): number {
  return cobbAngleFromLines(
    {x1:p1.x,y1:p1.y,x2:p2.x,y2:p2.y},
    {x1:p3.x,y1:p3.y,x2:p4.x,y2:p4.y},
  );
}

/** Slope-based variant (Maeda 2023) */
export function calculateCobbFromSlopes(upperSlopeDeg: number, lowerSlopeDeg: number): number {
  let diff = Math.abs(upperSlopeDeg - lowerSlopeDeg);
  if (diff > 180) diff = 360 - diff;
  if (diff > 90)  diff = 180 - diff;
  return Math.round(diff * 10) / 10;
}

/** Classify Cobb angle severity (SRS standard) */
export function classifyCobbSeverity(deg: number): 'normal' | 'mild' | 'moderate' | 'severe' {
  if (deg < 10)  return 'normal';
  if (deg < 25)  return 'mild';
  if (deg < 45)  return 'moderate';
  return 'severe';
}

/** Euclidean distance between two points */
export function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}
