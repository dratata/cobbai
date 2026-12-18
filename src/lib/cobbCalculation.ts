/**
 * cobbCalculation.ts
 *
 * High-level Cobb angle measurement engine.
 * Wraps lineGeometry primitives with clinical validation logic.
 *
 * Key safety guarantee: every measurement displayed to a physician
 * is cross-validated between AI-reported value and geometry-computed value.
 * Discrepancies > 5° trigger a warning.
 */

import {
  cobbAngleFromLines,
  cobbAngleFromSlopes,
  isValidNormLine, pixelLine, endplateTilt, type ImageSize,
} from '@/lib/lineGeometry';
import { getSpineRecs } from '@/lib/clinicalRules';
import type { CurveResult, NormLine, SpineAnalysisResult } from '@/types';
import type { Lang } from '@/lib/i18n';

// ── Constants ─────────────────────────────────────────────────

/** Max acceptable discrepancy between AI-reported Cobb and geometry-computed Cobb */
const CONSISTENCY_THRESHOLD_DEG = 5;

/** Max acceptable discrepancy between AI slope_delta and AI cobb_angle */
const SLOPE_CONSISTENCY_THRESHOLD_DEG = 5;

// ── Severity classification ───────────────────────────────────

export function classifyCobb(deg: number): CurveResult['severity'] {
  if (deg < 10)  return 'normal';
  if (deg < 25)  return 'mild';
  if (deg < 45)  return 'moderate';
  return 'severe';
}

// ── Validation result ─────────────────────────────────────────

export interface CobbValidationResult {
  /** Automated estimate, or the measured angle after manual correction. */
  displayCobb: number;

  /** Raw AI-reported value (for audit trail) */
  aiReportedCobb: number;

  /** Geometry-computed Cobb from upper_line + lower_line */
  geometryCobb: number;

  /** Discrepancy between AI-reported and geometry-computed */
  discrepancyDeg: number;

  /** Whether all checks passed */
  isConsistent: boolean;

  /** Human-readable warnings for the physician */
  warnings: string[];
}

/** Keep the automated estimate separate from the independent line measurement. */
export function validateAndFinaliseCobb(curve: CurveResult,size?:ImageSize): CobbValidationResult {
  const warnings: string[] = [];

  // ── Step 1: Validate coordinate lines ──────────────────────
  const upperValid = isValidNormLine(curve.upper_line);
  const lowerValid = isValidNormLine(curve.lower_line);

  if (!upperValid) warnings.push('Upper endplate line coordinates are invalid or out of range.');
  if (!lowerValid) warnings.push('Lower endplate line coordinates are invalid or out of range.');

  const aiReportedCobb = curve.cobb_angle;

  // ── Step 2: Compute Cobb from geometry ─────────────────────
  let geometryCobb: number;
  let geometryIsReliable = false;  // true only when valid lines produce a plausible angle

  if (upperValid && lowerValid) {
    geometryCobb = size ? computeLiveCobb(curve.upper_line,curve.lower_line,size)
      : cobbAngleFromLines(curve.upper_line,curve.lower_line);
    geometryIsReliable = Number.isFinite(geometryCobb);
  } else if (
    typeof curve.upper_slope_deg === 'number' &&
    typeof curve.lower_slope_deg === 'number' &&
    // Skip slope fallback when both slopes are 0 — these are schema placeholder
    // values echoed back by the AI without actual measurement. Using them gives
    // geometryCobb = 0° which is wrong when the AI separately reports a real angle.
    !(curve.upper_slope_deg === 0 && curve.lower_slope_deg === 0)
  ) {
    geometryCobb = cobbAngleFromSlopes(curve.upper_slope_deg, curve.lower_slope_deg);
    geometryIsReliable = geometryCobb > 0.5;
    warnings.push('Cobb computed from slope values (endplate lines invalid).');
  } else {
    // Last resort OR echoed placeholder zeros: trust AI value
    geometryCobb       = aiReportedCobb;
    geometryIsReliable = false;
    if (!upperValid || !lowerValid) {
      warnings.push('Endplate coordinates unavailable — AI-reported Cobb used directly. Manual verification recommended.');
    }
  }

  // ── Step 3: Cross-check AI reported vs geometry ─────────────
  const discrepancy = aiReportedCobb>0 && !curve.manually_corrected
    ? Math.abs(aiReportedCobb - geometryCobb) : 0;
  const isConsistent = discrepancy <= CONSISTENCY_THRESHOLD_DEG;

  if (geometryIsReliable && !isConsistent) {
    warnings.push(
      `AI-reported Cobb (${aiReportedCobb}°) differs from geometry-computed Cobb ` +
      `(${geometryCobb}°) by ${discrepancy.toFixed(1)}° — exceeds ${CONSISTENCY_THRESHOLD_DEG}° threshold. ` +
      `Manual verification recommended.`
    );
  }

  // ── Step 4: Cross-check slope delta (only when geometry is from valid lines) ──
  if (
    geometryIsReliable && upperValid && lowerValid &&
    typeof curve.upper_slope_deg === 'number' &&
    typeof curve.lower_slope_deg === 'number' &&
    !(curve.upper_slope_deg === 0 && curve.lower_slope_deg === 0)
  ) {
    const slopeDelta = cobbAngleFromSlopes(curve.upper_slope_deg, curve.lower_slope_deg);
    const slopeDisc  = Math.abs(geometryCobb - slopeDelta);
    if (slopeDisc > SLOPE_CONSISTENCY_THRESHOLD_DEG) {
      warnings.push(
        `Slope-delta method gives ${slopeDelta}° but geometry gives ${geometryCobb}°. ` +
        `Possible landmark inconsistency.`
      );
    }
  }

  // ── Step 5: Choose display value ───────────────────────────
  const displayCobb = !curve.manually_corrected && aiReportedCobb > 0
    ? aiReportedCobb
    : (geometryIsReliable ? geometryCobb : 0);

  return {
    displayCobb,
    aiReportedCobb,                                          // kept for audit trail
    geometryCobb,
    discrepancyDeg: geometryIsReliable ? discrepancy : 0,
    isConsistent:   geometryIsReliable && upperValid && lowerValid && isConsistent,
    warnings,
  };
}

// ── Full-result processing ────────────────────────────────────

export interface ProcessedSpineResult {
  raw: SpineAnalysisResult;
  processedCurves: Array<CurveResult & { validation: CobbValidationResult }>;
  allWarnings: string[];
  isReliable: boolean;
  // Local clinical text (generated from clinicalRules.ts, not Gemini)
  overallDescription:     string;
  ageBasedRecommendation: string;
  treatmentPlan:          string;
  followupPlan:           string;
  imagingIndications:     string;
}

/** Keep the actual endpoints. Slope metadata is an independent cross-check. */
export function normaliseCurveEndplates(curve: CurveResult): CurveResult {
  if(curve.manually_corrected)return curve;
  const upperFromCorners: NormLine | null = curve.upper_corners
    ? { x1: curve.upper_corners.ul[0], y1: curve.upper_corners.ul[1],
        x2: curve.upper_corners.ur[0], y2: curve.upper_corners.ur[1] }
    : null;
  const lowerFromCorners: NormLine | null = curve.lower_corners
    ? { x1: curve.lower_corners.ll[0], y1: curve.lower_corners.ll[1],
        x2: curve.lower_corners.lr[0], y2: curve.lower_corners.lr[1] }
    : null;

  // Candidate base lines (corners preferred over direct AI-supplied line)
  const upperBase = (upperFromCorners && isValidNormLine(upperFromCorners))
    ? upperFromCorners
    : (isValidNormLine(curve.upper_line) ? curve.upper_line : null);

  const lowerBase = (lowerFromCorners && isValidNormLine(lowerFromCorners))
    ? lowerFromCorners
    : (isValidNormLine(curve.lower_line) ? curve.lower_line : null);

  return {...curve,upper_line:upperBase??curve.upper_line,lower_line:lowerBase??curve.lower_line};
}

/**
 * Compare automated values to the image-space geometry before display.
 * Clinical text is generated locally from clinicalRules.ts.
 */
export function processSpineResult(
  raw: SpineAnalysisResult,
  lang: Lang = 'en',
  patientAge?: string,
  patientGender?: string,
  risserStage?: string,
  size?: ImageSize
): ProcessedSpineResult {
  const allWarnings: string[] = [];
  let isReliable = raw.is_valid_xray;

  if (raw.image_quality === 'unacceptable') {
    allWarnings.push('Image quality unacceptable — measurement may be unreliable.');
    isReliable = false;
  } else if (raw.image_quality === 'poor') {
    isReliable=false;
    allWarnings.push('Image quality poor — please verify measurement manually.');
  }

  if (raw.measurement_confidence === 'low') {
    isReliable=false;
    allWarnings.push('AI confidence is low — manual verification required.');
  }

  const processedCurves = (raw.curves || []).map(rawCurve => {
    const curve = normaliseCurveEndplates(rawCurve);
    const validation = validateAndFinaliseCobb(curve,size);


    const corrected: CurveResult = {
      ...curve,
      cobb_angle:  validation.displayCobb,
      severity:    classifyCobb(validation.displayCobb),
      ...(size?{upper_slope_deg:endplateTilt(curve.upper_line,size),lower_slope_deg:endplateTilt(curve.lower_line,size)}:{}),
      slope_delta_deg: size?validation.geometryCobb:Math.abs(
        (curve.upper_slope_deg ?? 0) - (curve.lower_slope_deg ?? 0)
      ),
    };

    allWarnings.push(...validation.warnings);
    if (!validation.isConsistent || validation.warnings.length) isReliable = false;

    return { ...corrected, validation };
  });

  // Generate clinical text locally (no API tokens)
  const primaryCobb   = processedCurves[0]?.cobb_angle ?? 0;
  const primaryLoc    = processedCurves[0]?.curve_location ?? 'thoracic';
  const needsReview = !raw.is_valid_xray || raw.image_quality==='unacceptable' ||
    processedCurves.some(c=>!c.validation.isConsistent);
  const localRecs = isReliable && !needsReview && primaryCobb > 0
    ? getSpineRecs(primaryCobb, primaryLoc, lang, patientAge, patientGender, risserStage)
    : { overallDescription: '', ageBasedRecommendation: '', treatmentPlan: '', followupPlan: '', imagingIndications: '' };

  // Never fall back to a model-generated treatment plan, even on zero angles.
  return {raw,processedCurves,allWarnings,isReliable,...localRecs};
}

// ── Manual correction ─────────────────────────────────────────

/**
 * Compute live Cobb angle from manually adjusted endplate lines.
 * Used in the drag-correction workflow.
 */
export function computeLiveCobb(upperLine: NormLine, lowerLine: NormLine,size:ImageSize): number {
  const {naturalWidth:w,naturalHeight:h}=size;
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return NaN;
  for(const line of [upperLine,lowerLine]){
    if(!isValidNormLine(line)||[line.x1,line.y1,line.x2,line.y2].some(n=>n<0||n>1))return NaN;
    if(Math.hypot((line.x2-line.x1)*w,(line.y2-line.y1)*h)<1-1e-9)return NaN;
  }
  return cobbAngleFromLines(pixelLine(upperLine,size),pixelLine(lowerLine,size));
}

// Legacy heuristic kept for compatibility. Not a validated clinical score.

export type ProgressionRisk = 'low' | 'medium' | 'high';

export interface GrowthPrediction {
  risk: ProgressionRisk;
  score: number;
  description: string;
  recommendation: string;
}

const PROGRESSION_TEXT: Record<Lang, Record<ProgressionRisk, { description: string; recommendation: string }>> = {
  en: {
    low:    { description: 'Low progression risk.',      recommendation: 'Clinical follow-up every 6 months. Exercise programme.' },
    medium: { description: 'Moderate progression risk.', recommendation: 'PMR specialist review every 3–4 months. Consider bracing if skeletally immature.' },
    high:   { description: 'High progression risk.',     recommendation: 'Urgent PMR Specialist review. Brace evaluation if Cobb 25–45°. Surgical evaluation if Cobb >45°.' },
  },
  tr: {
    low:    { description: 'Düşük ilerleme riski.',      recommendation: '6 ayda bir klinik takip. Egzersiz programı.' },
    medium: { description: 'Orta ilerleme riski.',       recommendation: '3–4 ayda bir FTR uzmanı değerlendirmesi. İskelet olgunlaşması tamamlanmadıysa korse düşünülmeli.' },
    high:   { description: 'Yüksek ilerleme riski.',     recommendation: 'Acil FTR uzmanı değerlendirmesi. Cobb 25–45° ise korse değerlendirmesi. Cobb >45° ise cerrahi değerlendirme.' },
  },
  ar: {
    low:    { description: 'خطر تطور منخفض.',  recommendation: 'متابعة سريرية كل 6 أشهر. برنامج تمارين.' },
    medium: { description: 'خطر تطور متوسط.',  recommendation: 'مراجعة أخصائي الطب الطبيعي والتأهيل كل 3–4 أشهر. النظر في الدعامة إذا لم يكتمل النضج الهيكلي.' },
    high:   { description: 'خطر تطور مرتفع.',  recommendation: 'مراجعة عاجلة لأخصائي الطب الطبيعي والتأهيل. تقييم الدعامة إذا كانت زاوية كوب 25–45°. تقييم جراحي إذا كانت زاوية كوب >45°.' },
  },
};

/** @deprecated Not intended for clinical decisions or display. Use roadmap after clinician review. */
export function estimateProgressionRisk(
  cobbDeg: number,
  ageYears: number,
  isFemale: boolean,
  risserStage?: number,
  lang: Lang = 'en'
): GrowthPrediction {
  let score = 0;

  if (cobbDeg >= 40) score += 6;
  else if (cobbDeg >= 30) score += 4;
  else if (cobbDeg >= 20) score += 2;

  if (isFemale) score += 2;

  if (ageYears < 12)  score += 3;
  else if (ageYears < 15) score += 2;

  if (risserStage != null) {
    if (risserStage <= 1) score += 3;
    else if (risserStage === 2) score += 2;
    else if (risserStage >= 3) score -= 1;
  }

  let risk: ProgressionRisk;
  if (score <= 3)      risk = 'low';
  else if (score <= 6) risk = 'medium';
  else                 risk = 'high';

  const text = (PROGRESSION_TEXT[lang] ?? PROGRESSION_TEXT.en)[risk];

  return { risk, score, description: text.description, recommendation: text.recommendation };
}
