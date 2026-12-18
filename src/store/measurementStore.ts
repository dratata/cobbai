import { create } from 'zustand';
import type {
  LoadedImage, SpineAnalysisResult, FootAnalysisResult,
  CorrectionState, MeasurementSession, AppModality, AppLanguage, ImageQualityReport,
} from '@/types';
import type { ProcessedSpineResult } from '@/lib/cobbCalculation';
import type { ValidationOutcome } from '@/lib/validateAIResponse';
import { localDate } from '@/lib/studyArchive';
import { emptyManualWorkspace,type ManualWorkspace } from '@/lib/manualWorkspace';

function safeGet(storage: Storage, key: string): string | null {
  try { return storage.getItem(key); } catch { return null; }
}
function safeSet(storage: Storage, key: string, val: string): void {
  try { storage.setItem(key, val); } catch { /* quota or ITP */ }
}

export interface ImageControls {
  brightness:          number;   // [-80, +80]
  contrast:            number;   // [50, 200]
  overlayOpacity:      number;   // [0, 100]
  zoom:                number;   // [0.5, 4.0]
  showOverlay:         boolean;
  /** Show inferred intermediate vertebra labels (T6, T7 …) on overlay */
  showVertebraLabels:  boolean;
  /** Show apical vertebra diamond ◇ on overlay */
  showApexLabel:       boolean;
  inverted:           boolean;
}

export const DEFAULT_CONTROLS: ImageControls = {
  brightness: 0, contrast: 100, overlayOpacity: 100, zoom: 1.0, inverted:false,
  showOverlay: true,
  showVertebraLabels: true,  // ON by default — T6/T7/T8 labels appear without API calls
  showApexLabel: true,
};

export interface AppState {
  /* ── Domain ───────────────────────────────── */
  modality:         AppModality;
  language:         AppLanguage;
  consentGiven:     boolean;
  onboardingDone:   boolean;

  /* ── Image ────────────────────────────────── */
  loadedImage:       LoadedImage | null;
  imageRevision:     number;
  qualityReport:     ImageQualityReport | null;
  isPreprocessing:   boolean;

  /* ── Analysis ─────────────────────────────── */
  isAnalyzing:       boolean;
  spineResult:       SpineAnalysisResult | null;
  processedSpine:    ProcessedSpineResult | null;
  footResult:        FootAnalysisResult | null;
  validationOutcome: ValidationOutcome | null;
  analyzeError:      string | null;
  patientAge:        string;
  patientCode:       string;
  examDate:          string;
  patientGender:     string;
  risserStage:       string;

  /* ── Manual correction ────────────────────── */
  correction:        CorrectionState | null;
  manualWorkspace:   ManualWorkspace;
  showCorrection:    boolean;

  /* ── Image controls ───────────────────────── */
  controls:          ImageControls;

  /* ── UI panels ────────────────────────────── */
  showReport:        boolean;
  showComparison:    boolean;
  showHistory:       boolean;

  /* ── Doctor notes ─────────────────────────── */
  doctorNotes:       string;

  /* ── History sessions ─────────────────────── */
  history:           MeasurementSession[];

  /* ── Theme ────────────────────────────────── */
  lightMode:         boolean;

  /* ── Actions ──────────────────────────────── */
  setModality:       (m: AppModality) => void;
  setLanguage:       (l: AppLanguage) => void;
  setConsent:        (v: boolean) => void;
  setOnboardingDone: (v: boolean) => void;

  setLoadedImage:    (img: LoadedImage | null) => void;
  setQualityReport:  (r: ImageQualityReport | null) => void;
  setPreprocessing:  (v: boolean) => void;

  setAnalyzing:      (v: boolean) => void;
  setSpineResult:    (r: SpineAnalysisResult | null, p: ProcessedSpineResult | null, o: ValidationOutcome | null) => void;
  setFootResult:     (r: FootAnalysisResult | null) => void;
  setAnalyzeError:   (e: string | null) => void;
  setPatient:        (age: string, gender: string, risser?: string) => void;
  setEncounter:      (code:string, date:string) => void;

  setCorrection:     (c: CorrectionState | null) => void;
  setManualWorkspace:(workspace:ManualWorkspace)=>void;
  setShowCorrection: (v: boolean) => void;

  setControls:       (c: Partial<ImageControls>) => void;
  resetControls:     () => void;

  setShowReport:     (v: boolean) => void;
  setShowComparison: (v: boolean) => void;
  setShowHistory:    (v: boolean) => void;

  setDoctorNotes:    (n: string) => void;
  addToHistory:      (s: MeasurementSession) => void;

  toggleTheme:       () => void;

  resetImage:        () => void;
  resetAll:          () => void;
}

export const useMeasurementStore = create<AppState>((set) => ({
  modality:         'spine',
  language:         (safeGet(localStorage, 'cobbai_lang') as AppLanguage) ?? 'tr',
  consentGiven:     safeGet(sessionStorage, 'cobbai_role') === 'doctor',
  onboardingDone:   !!safeGet(localStorage, 'cobbai_onboard'),
  loadedImage:      null, imageRevision:0, qualityReport:    null, isPreprocessing:  false,
  isAnalyzing:      false,
  spineResult:      null, processedSpine:   null, footResult:       null,
  validationOutcome:null, analyzeError:     null,
  patientAge: '', patientGender: '', risserStage: '', patientCode:'', examDate:localDate(),
  correction: null, showCorrection: false, manualWorkspace:emptyManualWorkspace(),
  controls: { ...DEFAULT_CONTROLS },
  showReport: false, showComparison: false, showHistory: false,
  doctorNotes: '',
  history: [],
  lightMode: safeGet(localStorage, 'cobbai_theme') === 'light',

  setModality: (m) => set(s => s.modality === m ? s : ({
    modality:m, loadedImage:null, qualityReport:null, spineResult:null, processedSpine:null,
    manualWorkspace:emptyManualWorkspace(),
    footResult:null, validationOutcome:null, correction:null, showCorrection:false,
    isAnalyzing:false, isPreprocessing:false, analyzeError:null, doctorNotes:'',
    showReport:false, showComparison:false, showHistory:false, controls:{ ...DEFAULT_CONTROLS },
  })),
  setLanguage: (l) => { safeSet(localStorage, 'cobbai_lang', l); set({ language:l }); },
  setConsent:  (v) => set({ consentGiven:v }),
  setOnboardingDone: (v) => { if(v) { try { localStorage.setItem('cobbai_onboard','1'); } catch { /* quota */ } } set({ onboardingDone:v }); },

  setLoadedImage: (img) => set(s=>({
    imageRevision:s.imageRevision+1,
    loadedImage:img, spineResult:null, processedSpine:null, footResult:null,
    manualWorkspace:emptyManualWorkspace(),
    correction:null, showCorrection:false, analyzeError:null, qualityReport:null,
    validationOutcome:null, isAnalyzing:false,
    controls:{ ...DEFAULT_CONTROLS }, doctorNotes:'', showReport:false, showComparison:false, showHistory:false,
  })),
  setQualityReport:  (r) => set({ qualityReport:r }),
  setPreprocessing:  (v) => set({ isPreprocessing:v }),
  setAnalyzing:      (v) => set({ isAnalyzing:v }),

  setSpineResult: (r, p, o) => set({ spineResult:r, processedSpine:p, validationOutcome:o, analyzeError:null, correction:null, showCorrection:false, footResult:null }),
  setFootResult:  (r) => set({ footResult:r, analyzeError:null }),
  setAnalyzeError:(e) => set(e === null ? { analyzeError:null } : { analyzeError:e, isAnalyzing:false }),
  setPatient: (age, gender, risser) => set(s => {
    const nextRisser = risser ?? s.risserStage;
    if (s.patientAge === age && s.patientGender === gender && s.risserStage === nextRisser) return s;
    return {
      patientAge:age, patientGender:gender, risserStage:nextRisser,
      spineResult:null, processedSpine:null, footResult:null, validationOutcome:null,
      correction:null, showCorrection:false, showReport:false, showComparison:false, analyzeError:null,
    };
  }),
  setEncounter: (code,date) => set({patientCode:code,examDate:date}),

  setCorrection:     (c) => set({ correction:c }),
  setManualWorkspace:(workspace)=>set({manualWorkspace:workspace}),
  setShowCorrection: (v) => set({ showCorrection:v }),

  setControls:    (c) => set(s => ({ controls:{ ...s.controls, ...c } })),
  resetControls:  () => set({ controls:{ ...DEFAULT_CONTROLS } }),

  setShowReport:     (v) => set({ showReport:v }),
  setShowComparison: (v) => set({ showComparison:v }),
  setShowHistory:    (v) => set({ showHistory:v }),

  setDoctorNotes:    (n) => set({ doctorNotes:n }),
  addToHistory:      (s) => set(st => ({ history:[s,...st.history].slice(0,10) })),

  toggleTheme: () => set(s => {
    const next = !s.lightMode;
    safeSet(localStorage, 'cobbai_theme', next?'light':'dark');
    document.body.classList.toggle('light-mode', next);
    return { lightMode:next };
  }),

  resetImage: () => set({
    manualWorkspace:emptyManualWorkspace(),
    loadedImage:null, qualityReport:null,
    validationOutcome:null, isAnalyzing:false, isPreprocessing:false,
    spineResult:null, processedSpine:null, footResult:null,
    correction:null, showCorrection:false, analyzeError:null,
    controls:{ ...DEFAULT_CONTROLS }, doctorNotes:'',
    showReport:false, showComparison:false, showHistory:false,
  }),
  resetAll: () => set(s=>({
    imageRevision:s.imageRevision+1,
    manualWorkspace:emptyManualWorkspace(),
    loadedImage:null, qualityReport:null,
    validationOutcome:null, isAnalyzing:false, isPreprocessing:false, history:[],
    spineResult:null, processedSpine:null, footResult:null,
    correction:null, showCorrection:false, analyzeError:null,
    controls:{ ...DEFAULT_CONTROLS }, doctorNotes:'',
    showReport:false, showComparison:false, showHistory:false,
    patientAge:'', patientGender:'', risserStage:'', patientCode:'', examDate:localDate(),
  })),
}));

export function selectCanAnalyze(s: AppState): boolean {
  return s.consentGiven && s.loadedImage !== null && !s.isAnalyzing && !s.isPreprocessing;
}
