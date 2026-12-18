/**
 * App.tsx — CobbAI v2
 * Full clinical workflow with all features from the legacy app.
 */

import React, { lazy, useEffect, useRef, useCallback, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useMeasurementStore, selectCanAnalyze } from '@/store/measurementStore';
import { classifyCobb, processSpineResult } from '@/lib/cobbCalculation';
import { safeParseSpineResult, safeParseFootResult } from '@/lib/validateAIResponse';
import { localSpineImage, analyseImageQuality, preprocessXray, autoCropBlackBorders, normalizeExifOrientation } from '@/lib/imagePreprocessing';
import { hashBase64, getCachedResult, setCachedResult, clearAllCache, clearTrackingHistory, clearAllLocalData } from '@/lib/imageCache';
import { getT } from '@/lib/i18n';
import { getWorkflowCopy } from '@/lib/workflowCopy';
import { WorkflowGuide } from '@/components/WorkflowGuide/WorkflowGuide';
import StudyArchive from '@/components/StudyArchive/StudyArchive';
import ProjectControls from '@/components/ProjectControls/ProjectControls';
import { getProjectCopy } from '@/lib/projectCopy';
import { completeManualMeasurements, MAX_MANUAL_MEASUREMENTS } from '@/lib/manualWorkspace';
import { useLocalCobb } from '@/lib/useLocalCobb';
import { endPoints } from '@/lib/localCobb';
import { localCopy,localReview,LocalPanel,LocalOverlay } from '@/components/LocalCobb';
import { MAX_PROJECT_BYTES,parseMeasurementProject,verifyProjectImage } from '@/lib/measurementProject';
import type { StudyDraft } from '@/lib/studyArchive';
import { SafeSuspense } from '@/components/ErrorBoundary/ErrorBoundary';
import CobbAILogo    from '@/components/CobbAILogo';
import AILoadingScreen from '@/components/AILoadingScreen';
import type { AnalyzeSpineRequest, SpineAnalysisResult } from '@/types';

// ── Lazy-loaded heavy components ──────────────────────────────
const CobbOverlay           = lazy(() => import('@/components/CobbOverlay/CobbOverlay'));
const ManualCorrectionPanel = lazy(() => import('@/components/ManualCorrectionPanel/ManualCorrectionPanel'));
const SpineResults          = lazy(() => import('@/components/SpineResults/SpineResults'));
const FootResults           = lazy(() => import('@/components/FootResults/FootResults'));
const ReportModal           = lazy(() => import('@/components/ReportModal/ReportModal'));
const ComparisonPanel       = lazy(() => import('@/components/ComparisonPanel/ComparisonPanel'));
const TrackingPanel         = lazy(() => import('@/components/TrackingPanel/TrackingPanel'));
const SurgimapLitePanel     = lazy(() => import('@/components/SurgimapLitePanel/SurgimapLitePanel'));
const AdvancedManualTool    = lazy(() => import('@/components/SurgimapTool/AdvancedManualTool'));
const ValidationDashboard   = lazy(() => import('@/components/ValidationDashboard/ValidationDashboard'));

// ── Eagerly-loaded small components ──────────────────────────
import { Sidebar }       from '@/components/Sidebar/Sidebar';
import { LandingScreen } from '@/components/LandingScreen/LandingScreen';
import { ConsentModal }  from '@/components/ConsentModal/ConsentModal';
import { PatientBar }    from '@/components/PatientBar/PatientBar';
import { ClinicalReview } from '@/components/ClinicalReview';
import { ImageControls } from '@/components/ImageControls/ImageControls';


// ── Helpers ───────────────────────────────────────────────────
const Spinner: React.FC<{ label?: string }> = ({ label }) => {
  const lang = useMeasurementStore(s => s.language);
  const defaultLabel = lang === 'ar' ? 'جارٍ التحميل…' : lang === 'en' ? 'Loading…' : 'Yükleniyor…';
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:12, padding:'2rem', color:'#7a8fa0', fontSize:14 }}>
      <div style={{ width:36, height:36, border:'3px solid rgba(0,200,83,.2)', borderTopColor:'#00c853', borderRadius:'50%', animation:'_spin .75s linear infinite' }} />
      {label ?? defaultLabel}
      <style>{`@keyframes _spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
};

// ── Main App ──────────────────────────────────────────────────
const App: React.FC = () => {
  // ── Zustand granular selectors (Re-render optimisation) ────────
  // Problem: `useMeasurementStore()` without a selector subscribes to ALL
  // store changes and re-renders App.tsx on every state mutation — including
  // rapid changes like `isAnalyzing`, `controls.zoom`, etc.
  //
  // Fix strategy:
  //  • Frequent UI-critical booleans → individual selectors (stable refs)
  //  • Grouped theme/locale → useShallow so only language/theme changes trigger
  //  • Broad `store` kept only for rarely-changing data (patient info, results)
  //    that the JSX tree needs for conditional rendering
  const { lightMode, language } = useMeasurementStore(
    useShallow(s => ({ lightMode: s.lightMode, language: s.language }))
  );
  // These change often during analysis — separate subscriptions avoid
  // cascading re-renders through the whole component tree.
  const isAnalyzing  = useMeasurementStore(s => s.isAnalyzing);
  const isPreproc    = useMeasurementStore(s => s.isPreprocessing);
  const controls     = useMeasurementStore(useShallow(s => s.controls));

  // Explicit selector excludes `controls`, `isAnalyzing`, `isPreprocessing`
  // (already subscribed above) so rapid changes to those don't cause an
  // extra App.tsx re-render through this subscription.
  const store = useMeasurementStore(useShallow(s => ({
    analyzeError:      s.analyzeError,
    consentGiven:      s.consentGiven,
    doctorNotes:       s.doctorNotes,
    footResult:        s.footResult,
    language:          s.language,
    lightMode:         s.lightMode,
    loadedImage:       s.loadedImage,
    imageRevision:     s.imageRevision,
    manualWorkspace:   s.manualWorkspace,
    modality:          s.modality,
    patientAge:        s.patientAge,
    patientCode:       s.patientCode,
    examDate:          s.examDate,
    patientGender:     s.patientGender,
    processedSpine:    s.processedSpine,
    qualityReport:     s.qualityReport,
    risserStage:       s.risserStage,
    showComparison:    s.showComparison,
    showCorrection:    s.showCorrection,
    showHistory:       s.showHistory,
    showReport:        s.showReport,
    spineResult:       s.spineResult,
    validationOutcome: s.validationOutcome,
    addToHistory:      s.addToHistory,
    resetControls:     s.resetControls,
    resetImage:        s.resetImage,
    resetAll:          s.resetAll,
    setAnalyzeError:   s.setAnalyzeError,
    setAnalyzing:      s.setAnalyzing,
    setConsent:        s.setConsent,
    setControls:       s.setControls,
    setDoctorNotes:    s.setDoctorNotes,
    setFootResult:     s.setFootResult,
    setLanguage:       s.setLanguage,
    setLoadedImage:    s.setLoadedImage,
    setManualWorkspace:s.setManualWorkspace,
    setModality:       s.setModality,
    setPatient:        s.setPatient,
    setEncounter:      s.setEncounter,
    setPreprocessing:  s.setPreprocessing,
    setQualityReport:  s.setQualityReport,
    setShowComparison: s.setShowComparison,
    setShowCorrection: s.setShowCorrection,
    setShowHistory:    s.setShowHistory,
    setShowReport:     s.setShowReport,
    setSpineResult:    s.setSpineResult,
    toggleTheme:       s.toggleTheme,
  })));
  const canAnalyze = useMeasurementStore(selectCanAnalyze);
  const t          = getT(language);
  const workflow = getWorkflowCopy(language);
  const projectText=getProjectCopy(language);
  const local=useLocalCobb(store.modality==='spine'?store.loadedImage:null,store.qualityReport);
  const localText=localCopy[language];
  const detected=local.result?.status==='ready'?local.result.detection:null;
  const [stacked,setStacked]=useState(()=>window.matchMedia('(max-width: 900px)').matches);
  useEffect(()=>{
    const query=window.matchMedia('(max-width: 900px)');
    const sync=()=>setStacked(query.matches);
    query.addEventListener('change',sync);
    return ()=>query.removeEventListener('change',sync);
  },[]);

  const fileRef         = useRef<HTMLInputElement>(null);
  const imgRef          = useRef<HTMLImageElement>(null);
  const abortRef        = useRef<AbortController | null>(null);
  const analyzingRef    = useRef(false);
  // Fix 2 (Memory Leak): keep a ref to handleFile so the global drop listener
  // can be registered ONCE (empty dep array) and always call the latest version.
  // Previously the effect depended on [handleFile] which re-registers on every
  // store update, causing listener pile-up after many renders.
  const handleFileRef   = useRef<(f: File) => void>(() => {});
  // Fix 3 (Race Condition): unique symbol per analysis run; guards catch/finally
  const analysisIdRef   = useRef<symbol | null>(null);
  const uploadIdRef = useRef<symbol | null>(null);
  const pendingManualProjectRef=useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 429 retry counter — reset to 0 on each user-initiated analysis
  const retryCountRef   = useRef(0);
  const MAX_AUTO_RETRIES = 3;

  const [selectedCurveIdx, setSelectedCurveIdx]   = useState(0);
  const [showPrivacy, setShowPrivacy]             = useState(false);
  const [isManualMode, setIsManualMode]           = useState(false);
  const [replacementError,setReplacementError]=useState('');
  const [manualCobb, setManualCobb]               = useState<number | null>(null);
  const [manualReportSnapshot,setManualReportSnapshot]=useState<string|null>(null);
  const [projectError,setProjectError]=useState('');
  const [showValidation, setShowValidation]       = useState(false);
  const [analyzeBtnPressed, setAnalyzeBtnPressed] = useState(false);
  const [uiToast, setUiToast]                     = useState<string | null>(null);
  // Rate limiting (#27): 10-second client-side cooldown after each analysis.
  // Prevents rapid-fire clicking that would burn API tokens.
  const [cooldownSec, setCooldownSec] = useState(0);
  const cooldownRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  // Online permission belongs only to the current image and patient.
  const [onlineConsent,setOnlineConsent]=useState<string|null>(null);
  const scope=JSON.stringify([store.imageRevision,store.modality,store.patientCode,store.examDate,store.patientAge,store.patientGender]);
  const kvkkAccepted=onlineConsent===scope;
  useEffect(()=>{setOnlineConsent(null)},[scope]);
  const [sidebarOpen, setSidebarOpen]   = useState(false);

  const cancelAnalysis = useCallback(() => {
    analysisIdRef.current = null;
    abortRef.current?.abort();
    analyzingRef.current = false;
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    useMeasurementStore.getState().setAnalyzing(false);
  }, []);

  const openManualTool = () => {
    // A scheduled retry belongs to the previous automated workflow.
    cancelAnalysis();
    store.setAnalyzeError(null);
    setManualCobb(null);
    setIsManualMode(true);
  };

  const points=detected?endPoints(detected.bodies,detected.upper,detected.lower):null;
  const previous=points&&store.manualWorkspace.measurements.find(m=>m.origin==='local'&&
    m.points.length===4&&m.points.every((p,i)=>p.x===points[i].x&&p.y===points[i].y));
  const reviewLocal = () => {
    if(!points||!detected)return;
    const {measurements}=store.manualWorkspace;
    if(previous){
      store.setManualWorkspace({measurements,activeId:previous.id});
    }else{
      const keep=measurements.length===1&&!measurements[0].points.length ? [] : measurements;
      if(keep.length>=MAX_MANUAL_MEASUREMENTS)return;
      const base='Cobb · '+localText.source;
      let label=base,n=1;
      while(keep.some(m=>m.label===label))label=base+' '+(++n);
      const id=crypto.randomUUID();
      store.setManualWorkspace({activeId:id,measurements:[...keep,{id,label,origin:'local',points,localReview:localReview(detected)}]});
    }
    openManualTool();
  };

  // A result belongs to the exact image and patient context that requested it.
  useEffect(() => {
    cancelAnalysis();
    setManualReportSnapshot(null);
    setProjectError('');
    setReplacementError('');
    setSelectedCurveIdx(0);
    setShowValidation(false);
    setCooldownSec(0);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
  }, [store.loadedImage, store.modality, store.patientAge, store.patientGender, language, cancelAnalysis]);

  useEffect(()=>{
    setIsManualMode(pendingManualProjectRef.current);
    pendingManualProjectRef.current=false;
    setManualCobb(null);
  },[store.loadedImage,store.modality]);

  useEffect(() => () => {
    uploadIdRef.current = null;
    analysisIdRef.current = null;
    abortRef.current?.abort();
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
  }, []);

  // Cleanup cooldown interval on unmount
  useEffect(() => {
    if (!kvkkAccepted) cancelAnalysis();
  }, [kvkkAccepted, cancelAnalysis]);

  useEffect(() => {
    uploadIdRef.current = null;
    useMeasurementStore.getState().setPreprocessing(false);
  }, [store.modality]);

  useEffect(() => () => { if (cooldownRef.current) clearInterval(cooldownRef.current); }, []);

  // Clear stale cache entries on mount — ensures old hash-collision results
  // (e.g. always "27.8°") are not served from a previous session.
  useEffect(() => {
    const CACHE_VERSION = 'v4'; // bump when cache format/hash changes
    try {
      if (sessionStorage.getItem('cobbai_cache_ver') !== CACHE_VERSION) {
        Object.keys(sessionStorage)
          .filter(k => k.startsWith('cobbai_cache_'))
          .forEach(k => sessionStorage.removeItem(k));
        sessionStorage.setItem('cobbai_cache_ver', CACHE_VERSION);
      }
    } catch { /* iOS Safari private browsing */ }
  }, []);

  useEffect(() => {
    document.body.classList.toggle('light-mode', lightMode);
    document.documentElement.lang = language;
    document.documentElement.dir  = language === 'ar' ? 'rtl' : 'ltr';
  }, [lightMode, language]);

  // ── File upload ──────────────────────────────────────────────
  const handleFile = useCallback(async (file: File) => {
    const state=useMeasurementStore.getState();
    if(state.isAnalyzing||state.isPreprocessing||state.showReport)return;
    const fail=state.loadedImage?setReplacementError:store.setAnalyzeError;
    setReplacementError('');
    const messages = getWorkflowCopy(useMeasurementStore.getState().language);
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      fail(messages.fileType);
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      fail(messages.fileTooLarge);
      return;
    }
    cancelAnalysis();
    const uploadId = Symbol('upload');
    uploadIdRef.current = uploadId;
    store.setAnalyzeError(null);
    store.setPreprocessing(true);

    // Fix 2 — Base64 DOM bloat: use URL.createObjectURL() instead of FileReader.
    //
    // FileReader.readAsDataURL() converts a 5 MB JPEG to a ~7 MB base64 string
    // that lives in the JS heap for the entire session. URL.createObjectURL()
    // creates a tiny reference string (≈60 chars); the actual file bytes stay
    // as a native Blob managed by the browser — no heap inflation.
    //
    // All downstream functions (normalizeExifOrientation, autoCropBlackBorders,
    // preprocessXray) accept both data: URLs and blob: URLs because they
    // ultimately call `new Image(); img.src = url` or createImageBitmap(blob).
    //
    // We revoke the blob URL in the finally block so the browser can release
    // its internal Blob store reference once processing is complete.
    const blobUrl = URL.createObjectURL(file);

    try {
      const img = new Image();
      img.src   = blobUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload  = () => resolve();
        img.onerror = () => reject(
          new Error(
            store.language === 'tr'
              ? 'Görüntü okunamadı — dosya bozuk veya desteklenmeyen format (JPEG/PNG bekleniyor).'
              : store.language === 'ar'
              ? 'تعذّر قراءة الصورة — الملف تالف أو غير مدعوم.'
              : 'Image could not be decoded — file may be corrupt or unsupported (JPEG/PNG expected).'
          )
        );
      });
      const quality = await analyseImageQuality(img);

      const {base64,mimeType,width,height}=store.modality==='spine'
        ? localSpineImage(img)
        : await preprocessXray(await autoCropBlackBorders(await normalizeExifOrientation(blobUrl),15,20),
            {resize:true,histogramStretch:quality.score!=='good'});
      if (uploadIdRef.current !== uploadId) return;
      if(state.loadedImage&&!window.confirm(state.language==='tr'
        ?'Görüntü değiştirildiğinde mevcut çizimler, sonuçlar ve rapor notları silinecek. Devam edilsin mi?'
        :state.language==='ar'?'سيؤدي استبدال الصورة إلى مسح الرسومات والنتائج والملاحظات. هل تريد المتابعة؟'
        :'Replacing the image clears drawings, results and report notes. Continue?'))return;
      store.setLoadedImage({ base64, originalBase64: '', mimeType, naturalWidth:width, naturalHeight:height, filename:file.name });
      store.setQualityReport(quality);
      setIsManualMode(false); setManualCobb(null);
      setSelectedCurveIdx(0);
      store.setShowCorrection(false);
      store.setShowComparison(false);
      store.setShowHistory(false);
    } catch (err) {
      if (uploadIdRef.current !== uploadId) return;
      const msg = err instanceof Error ? err.message : String(err);
      fail(
        store.language === 'tr' ? 'Görüntü işlenirken bir hata oluştu: ' + msg :
        store.language === 'ar' ? 'حدث خطأ أثناء معالجة الصورة: ' + msg :
        'An error occurred while processing the image: ' + msg
      );
    } finally {
      if (uploadIdRef.current === uploadId) store.setPreprocessing(false);
      // Always revoke — releases the browser's Blob store reference
      URL.revokeObjectURL(blobUrl);
    }
  }, [store, cancelAnalysis]);

  // Fix 2: Keep handleFileRef pointing to the latest handleFile closure.
  const handleProjectFile=useCallback(async(file:File)=>{
    const id=Symbol('project');uploadIdRef.current=id;cancelAnalysis();
    store.setPreprocessing(true);setProjectError('');
    try{
      if(file.size>MAX_PROJECT_BYTES)throw new Error('invalid-project');
      const project=parseMeasurementProject(await file.text());
      const image=await verifyProjectImage(project.image);
      if(uploadIdRef.current!==id)return;
      if((store.loadedImage||store.patientCode)&&!window.confirm(getProjectCopy(store.language).replace))return;
      pendingManualProjectRef.current=true;
      store.setModality('spine');
      store.setLoadedImage(image);
      store.setPatient(project.patient.age,project.patient.gender,'');
      store.setEncounter(project.patient.code,project.patient.date);
      store.setManualWorkspace(project.workspace);
      store.setControls(project.adjustments);store.setDoctorNotes(project.notes);
    }catch{
      if(uploadIdRef.current===id)setProjectError(getProjectCopy(useMeasurementStore.getState().language).invalid);
    }finally{
      if(uploadIdRef.current===id)store.setPreprocessing(false);
    }
  },[store,cancelAnalysis]);

  // This MUST be at component level — hooks cannot be called inside callbacks.
  // (Previously was accidentally placed inside handleFile's try block → React error #321)
  useEffect(() => { handleFileRef.current = handleFile; }, [handleFile]);

  // Global drag-drop: registered ONCE on mount (empty dep array).
  // Uses handleFileRef so it always calls the latest handleFile without
  // re-registering listeners on every render — prevents event listener pile-up.
  useEffect(() => {
    const stop = (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); };
    const onDrop = (e: DragEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (!e.dataTransfer?.files?.length) return;          // DOM drag, not a file
      if (!fileRef.current||useMeasurementStore.getState().loadedImage) return;
      const file = e.dataTransfer.files[0];
      if (file) handleFileRef.current(file);
    };
    const paste=(event:ClipboardEvent)=>{
      const state=useMeasurementStore.getState();
      if(!fileRef.current||state.loadedImage||state.isPreprocessing||event.defaultPrevented||
        (event.target instanceof HTMLElement&&event.target.closest('input,textarea,select,[contenteditable],[role="dialog"]')))return;
      const file=event.clipboardData?.files[0];
      if(!file?.type.startsWith('image/'))return;
      event.preventDefault();
      handleFileRef.current(file);
    };
    window.addEventListener('paste',paste);
    window.addEventListener('dragover', stop);
    window.addEventListener('drop',     onDrop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('paste',paste);
      window.removeEventListener('drop',     onDrop);
    };
  }, []);

  // ── Analysis with caching + debounce ─────────────────────────
  const runAnalysis = useCallback(async (forceRefresh = false, _isAutoRetry = false) => {
    if (!canAnalyze || !store.loadedImage || !kvkkAccepted) return;
    if (analyzingRef.current) return;  // debounce
    analyzingRef.current = true;

    // Reset retry counter on user-initiated (non-auto-retry) calls
    if (!_isAutoRetry) retryCountRef.current = 0;

    // Fix 3 (Race Condition): unique token for this analysis run.
    // If the user loads a new image and triggers a 2nd analysis before the 1st
    // finishes, analysisIdRef is updated to the new token. The old analysis's
    // catch/finally blocks check their token against the ref and bail out if
    // they're no longer the "active" run — preventing them from calling
    // setAnalyzing(false) or setAnalyzeError() over the new analysis's state.
    const analysisId = Symbol('analysis');
    analysisIdRef.current = analysisId;

    store.setAnalyzing(true); store.setAnalyzeError(null);

    // Abort previous request if still pending
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const ep = store.modality === 'spine' ? '/api/analyze-spine' : '/api/analyze-foot';
    let requestTimer: ReturnType<typeof setTimeout> | undefined;

    try {
      // ── Check cache first ──────────────────────────────────
      // Fix 2: pass patientAge + patientGender to cache key so that changing
      // demographics after upload correctly re-triggers the API call instead of
      // returning the stale cached result that used the old demographics.
      if (!forceRefresh) {
        const hash = await hashBase64(store.loadedImage.base64);
        if (analysisIdRef.current !== analysisId) return;
        const cached = getCachedResult<SpineAnalysisResult>(
          hash, store.modality, store.language,
          store.patientAge, store.patientGender
        );
        if (cached) {
          if (store.modality === 'spine') {
            const parsed = safeParseSpineResult(cached,store.loadedImage);
            if (parsed) {
              if (analysisIdRef.current !== analysisId) return; // race guard
              store.setSpineResult(parsed.result, processSpineResult(parsed.result, store.language, store.patientAge, store.patientGender, store.risserStage, store.loadedImage??undefined), parsed.outcome);
              store.setAnalyzing(false); analyzingRef.current = false;
              return;
            }
          } else if (store.modality === 'foot') {
            // Previously missing: foot results were cached but never read back
            const foot = safeParseFootResult(cached);
            if (foot) {
              if (analysisIdRef.current !== analysisId) return; // race guard
              store.setFootResult(foot);
              store.setAnalyzing(false); analyzingRef.current = false;
              return;
            }
          }
        }
      }

      // ── Call API ───────────────────────────────────────────
      // FIX: timer must stay active until the body is fully read, not just until
      // headers arrive. A server can send headers immediately but delay the body
      // (streaming / chunked response), leaving the app hung indefinitely.
      // clearTimeout is now called AFTER resp.text() resolves.
      if (analysisIdRef.current !== analysisId) return;
      requestTimer = setTimeout(() => controller.abort(), 90_000);
      // Create a compressed copy only after an explicit analysis request.
      const apiImage=store.modality==='spine'
        ? await preprocessXray(`data:${store.loadedImage.mimeType};base64,${store.loadedImage.base64}`,{resize:true,histogramStretch:false})
        : store.loadedImage;
      if(analysisIdRef.current!==analysisId||controller.signal.aborted)return;
      const payload: AnalyzeSpineRequest = {
        imageBase64: apiImage.base64,
        mimeType:    apiImage.mimeType,
        patientAge:  store.patientAge,
        patientGender: store.patientGender,
        lang:        store.language,
      };
      const resp = await fetch(ep, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify(payload), signal: controller.signal,
      });
      // Guard: sunucu bazen JSON değil düz metin döndürebilir (502, 504, cold-start hataları)
      let rawJson: unknown;
      const rawText = await resp.text();
      clearTimeout(requestTimer);
      if (analysisIdRef.current !== analysisId) return;
      try {
        rawJson = JSON.parse(rawText);
      } catch {
        const preview = rawText.slice(0, 120).replace(/\n/g, ' ');
        store.setAnalyzeError(
          store.language === 'tr'
            ? (resp.ok ? `Sunucu geçersiz yanıt döndürdü: ${preview}` : `Sunucu hatası (${resp.status}): ${preview}`)
            : store.language === 'ar'
            ? (resp.ok ? `استجابة غير صالحة من الخادم: ${preview}` : `خطأ في الخادم (${resp.status}): ${preview}`)
            : (resp.ok ? `Invalid server response: ${preview}` : `Server error (${resp.status}): ${preview}`)
        );
        return;
      }
      if (!resp.ok) {
        const errData = rawJson as { error?: string; retryAfter?: number };
        if (resp.status === 429) {
          const wait = errData.retryAfter ?? 5;
          retryCountRef.current += 1;
          if (retryCountRef.current > MAX_AUTO_RETRIES) {
            store.setAnalyzeError(
              store.language === 'tr'
                ? `Sunucu aşırı yoğun. Lütfen birkaç dakika bekleyip tekrar deneyin.`
                : store.language === 'ar'
                ? `الخادم مرهق. انتظر بضع دقائق وحاول مجدداً.`
                : `Server is overloaded. Please wait a few minutes and try again.`
            );
            return;
          }
          // Auto-retry: show countdown, release debounce, then automatically re-trigger.
          store.setAnalyzeError(
            store.language === 'tr'
              ? `⏳ Sunucu yoğun. ${wait} saniye içinde otomatik tekrar deneniyor… (${retryCountRef.current}/${MAX_AUTO_RETRIES})`
              : store.language === 'ar'
              ? `⏳ الخادم مشغول. إعادة المحاولة خلال ${wait} ثوانٍ… (${retryCountRef.current}/${MAX_AUTO_RETRIES})`
              : `⏳ Server busy. Auto-retrying in ${wait} seconds… (${retryCountRef.current}/${MAX_AUTO_RETRIES})`
          );
          retryTimerRef.current = setTimeout(() => {
            if (analysisIdRef.current === analysisId) {
              analyzingRef.current = false;
              store.setAnalyzeError(null);
              runAnalysis(forceRefresh, true);
            }
          }, wait * 1000);
          return;
        }
        store.setAnalyzeError(errData.error ?? (
          store.language === 'tr' ? `Sunucu hatası: ${resp.status}` :
          store.language === 'ar' ? `خطأ في الخادم: ${resp.status}` :
          `Server error: ${resp.status}`
        ));
        return;
      }

      // Race condition guard: if a newer analysis started while we were waiting
      // for the API response, discard this result instead of overwriting fresh state.
      if (analysisIdRef.current !== analysisId) return;

      if (store.modality === 'spine') {
        const parsed = safeParseSpineResult(rawJson,store.loadedImage);
        if (!parsed) {
          store.setAnalyzeError(
            store.language === 'tr' ? 'AI yanıtı geçersiz koordinatlar içeriyor. Lütfen tekrar deneyin.' :
            store.language === 'ar' ? 'استجابة الذكاء الاصطناعي تحتوي على إحداثيات غير صالحة. يرجى المحاولة مرة أخرى.' :
            'AI response contains invalid coordinates. Please try again.'
          );
          return;
        }
        try {
          const hash = await hashBase64(store.loadedImage.base64);
          setCachedResult(hash, store.modality, store.language, parsed.result,
                          store.patientAge, store.patientGender);
        } catch (qe) {
          console.warn('[CobbAI] localStorage quota exceeded — result not cached', qe);
        }
        if (analysisIdRef.current !== analysisId) return;
        store.setSpineResult(
          parsed.result,
          processSpineResult(parsed.result, store.language, store.patientAge, store.patientGender, store.risserStage, store.loadedImage??undefined),
          parsed.outcome
        );
        store.addToHistory({ id: Date.now().toString(), timestamp: new Date().toISOString(), modality:'spine', result: parsed.result, patientAge: store.patientAge, patientGender: store.patientGender });
      } else {
        const foot = safeParseFootResult(rawJson);
        if (!foot) {
          store.setAnalyzeError(
          store.language === 'tr' ? 'Ayak analizi sonucu geçersiz. Lütfen tekrar deneyin.' :
          store.language === 'ar' ? 'نتيجة تحليل القدم غير صالحة. يرجى المحاولة مرة أخرى.' :
          'Foot analysis result is invalid. Please try again.'
        );
          return;
        }
        try {
          const hash = await hashBase64(store.loadedImage.base64);
          setCachedResult(hash, store.modality, store.language, foot,
                          store.patientAge, store.patientGender);
        } catch (qe) {
          console.warn('[CobbAI] localStorage quota exceeded — foot result not cached', qe);
        }
        if (analysisIdRef.current !== analysisId) return;
        store.setFootResult(foot);
      }
    } catch(e) {
      const err = e as Error;
      // Fix 3 guard: skip if a newer analysis has taken over
      if (analysisIdRef.current !== analysisId) return;
      if (err.name === 'AbortError') {
        store.setAnalyzeError(getWorkflowCopy(store.language).timeout);
      } else {
        store.setAnalyzeError(err.message || (
        store.language === 'tr' ? 'Bağlantı zaman aşımına uğradı. Lütfen tekrar deneyin.' :
        store.language === 'ar' ? 'انتهت مهلة الاتصال. يرجى المحاولة مرة أخرى.' :
        'Connection timed out. Please try again.'
      ));
      }
    } finally {
      clearTimeout(requestTimer);
      // Fix 3 guard: only reset UI state if THIS run is still the active one
      if (analysisIdRef.current === analysisId) {
        store.setAnalyzing(false);
        analyzingRef.current = false;
      }
    }
  }, [canAnalyze, store, kvkkAccepted]);

  // ── Analyze button wrapper — press feedback + rate limiting ──
  const COOLDOWN_SECS = 10;
  const handleAnalyzeClick = useCallback(async (force = false) => {
    if (!canAnalyze || !kvkkAccepted || isAnalyzing || cooldownSec > 0) return;
    setAnalyzeBtnPressed(true);
    const pressTimer = setTimeout(() => setAnalyzeBtnPressed(false), 800);
    await runAnalysis(force);
    clearTimeout(pressTimer);
    setAnalyzeBtnPressed(false);
    if (!analysisIdRef.current) return;
    // Start cooldown so the user can't spam the API
    setCooldownSec(COOLDOWN_SECS);
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      setCooldownSec(prev => {
        if (prev <= 1) { clearInterval(cooldownRef.current!); cooldownRef.current = null; return 0; }
        return prev - 1;
      });
    }, 1000);
  }, [canAnalyze, kvkkAccepted, isAnalyzing, cooldownSec, runAnalysis]);

  // ── Canvas overlay export — HATA 2 FIX ────────────────────────
  // Problem: overlay canvas uses CSS object-fit:contain scaling.
  // Drawing it at naturalWidth×naturalHeight causes misaligned lines.
  // Fix: scale the overlay proportionally so lines land on the correct bones.
  const exportPNG = useCallback(() => {
    const img = imgRef.current;
    if (!img?.src || img.src === window.location.href) return;

    const natW = img.naturalWidth  || img.offsetWidth;
    const natH = img.naturalHeight || img.offsetHeight;

    const cvs = document.createElement('canvas');
    cvs.width  = natW;
    cvs.height = natH;
    const ctx = cvs.getContext('2d')!;
    ctx.drawImage(img, 0, 0, natW, natH);

    // HATA 2: Scale overlay from its CSS-rendered size to natural image size
    const overlay = document.querySelector('#overlay-canvas') as HTMLCanvasElement | null;
    if (overlay && controls.showOverlay && overlay.width > 0 && overlay.height > 0) {
      // overlay.width/height = CSS-rendered px via ResizeObserver
      // We need to draw it scaled to fill natW×natH
      ctx.drawImage(overlay, 0, 0, overlay.width, overlay.height, 0, 0, natW, natH);
    }

    // Branding strip
    const stripH = Math.round(natH * 0.05);
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(0, natH - stripH, natW, stripH);
    ctx.fillStyle = '#00c853';
    ctx.font = `bold ${Math.round(stripH * 0.38)}px monospace`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const cobb = store.processedSpine?.processedCurves[0]?.validation.geometryCobb ?? detected?.angle;
    ctx.fillText(
      `  ⚕ CobbAI${cobb != null && isFinite(cobb) ? ' | Cobb: ' + cobb + '°' : ''} | ${new Date().toLocaleDateString('tr-TR')} | cobbai.vercel.app`,
      0, natH - stripH / 2
    );

    // HATA 4 FIX: toDataURL() throws SecurityError if canvas is tainted by
    // cross-origin image (dragged from another browser tab).
    let dataUrl: string;
    try {
      dataUrl = cvs.toDataURL('image/png');
    } catch (e) {
      store.setAnalyzeError(
        store.language === 'tr'
          ? '⚠️ Bu görüntü güvenlik politikaları nedeniyle dışa aktarılamıyor. Görüntüyü önce bilgisayarınıza indirip yükleyin.'
          : store.language === 'ar'
          ? '⚠️ لا يمكن تصدير هذه الصورة لأسباب أمنية. يرجى تنزيل الصورة أولاً ثم تحميلها.'
          : '⚠️ This image cannot be exported due to security policies. Please download the image first, then upload it.'
      );
      return;
    }
    const a = document.createElement('a');
    a.download = 'cobbai-' + new Date().toISOString().slice(0, 10) + '.png';
    a.href = dataUrl;
    a.click();
  }, [store, controls, detected]);

  // ── Image filter string — uses granular `controls` selector ──
  const imgFilter = `brightness(${100 + controls.brightness}%) contrast(${controls.contrast}%)${controls.inverted?' invert(1)':''}`;

  // ── Derived labels (language aware) ─────────────────────────
  const sidebarLabels = {
    dl1:t.dl1,dl2:t.dl2,dl3:t.dl3,dl4:t.dl4,dl5:t.dl5,
    dn1:t.dn1,ds1:t.ds1,dn2:t.dn2,ds2:t.ds2,
    dn3:t.dn3,ds3:t.ds3,dn4:t.dn4,ds4:t.ds4,
    dn5:t.dn5,ds5:t.ds5,dn6:t.dn6,ds6:t.ds6,
    dn7:t.dn7,ds7:t.ds7,dn8:t.dn8,ds8:t.ds8,
    dnVal:t.dnVal,dsVal:t.dsVal,
  };

  const showResult  = !isManualMode && !!(store.spineResult || store.footResult);
  const showLocal = !showResult&&!isAnalyzing&&!isManualMode&&!!local.result;
  const clinicalCurve=store.processedSpine?.processedCurves[0];
  const clinicalAngle=isManualMode?manualCobb:showLocal?detected?.angle:
    showResult&&store.processedSpine?.isReliable&&clinicalCurve?.validation.isConsistent?clinicalCurve.cobb_angle:null;
  const clinicalSource=isManualMode?store.manualWorkspace.measurements.find(m=>m.id===store.manualWorkspace.activeId):
    showLocal&&detected?[detected.upper,detected.lower]:[clinicalCurve?.upper_line,clinicalCurve?.lower_line];
  const localPanel=showLocal&&local.result&&store.loadedImage&&<LocalPanel image={store.loadedImage} result={local.result} lang={language} onEdit={reviewLocal}
    select={local.select} reset={local.reset} onManual={openManualTool} onRetry={local.retry}
    full={store.manualWorkspace.measurements.length>=MAX_MANUAL_MEASUREMENTS&&!previous}/>;
  const localActive=store.manualWorkspace.measurements.find(m=>m.id===store.manualWorkspace.activeId&&m.origin==='local');
  const hasSpine    = !isManualMode && store.modality === 'spine' && !!store.processedSpine;
  const canEditSpine = hasSpine && !!store.processedSpine?.processedCurves.length;
  const hasFoot     = store.modality === 'foot'  && !!store.footResult;
  let studyDraft:StudyDraft|null=null;
  const completeManual=completeManualMeasurements(store.manualWorkspace);
  if(isManualMode&&completeManual.length){
    studyDraft={modality:'spine',view:'unknown',metrics:completeManual.map(m=>({label:m.label,value:m.angle,source:m.origin??'manual'}))};
  }else if(!isManualMode&&store.modality==='spine'&&store.processedSpine&&store.spineResult?.is_valid_xray
    &&store.processedSpine.processedCurves.every(c=>c.validation.isConsistent)){
    studyDraft={modality:'spine',view:store.spineResult.view_type,metrics:store.processedSpine.processedCurves.map((curve,index)=>({
      label:`Cobb ${index+1}: ${curve.upper_vertebra_name}–${curve.lower_vertebra_name}`,
      value:curve.cobb_angle,source:store.spineResult?.curves[index]?.manually_corrected?'corrected':'ai',
    }))};
  }else if(store.modality==='foot'&&store.footResult?.is_valid_xray&&store.footResult.meary_angle!=null){
    studyDraft={modality:'foot',view:'unknown',side:store.footResult.foot_side==='left'||store.footResult.foot_side==='right'?store.footResult.foot_side:'unknown',metrics:[{label:'Meary',value:store.footResult.meary_angle,source:'ai'}]};
  }
  if(studyDraft&&!studyDraft.metrics.length)studyDraft=null;

  // ── Render ────────────────────────────────────────────────────
  return (
    <>
      {/* Landing screen — every session */}
      {!store.consentGiven && (
        <LandingScreen
          lang={store.language}
          onDoctor={() => { store.setConsent(true); try { sessionStorage.setItem('cobbai_role','doctor'); } catch { /* ITP */ } }}
          onPatient={() => { window.location.href = '/patients.html'; }}
        />
      )}

      {/* Toast notification — auto-dismiss after 2 s */}
      {uiToast && (
        <div role="status" style={{
          position:'fixed', bottom:24, left:'50%', transform:'translateX(-50%)',
          zIndex:99999, background:'#0f2518', border:'1px solid #00c853',
          borderRadius:10, padding:'10px 22px', fontSize:14, fontWeight:600,
          color:'#00c853', boxShadow:'0 8px 32px rgba(0,0,0,.5)',
          animation:'_fadeIn .2s ease', whiteSpace:'nowrap',
          pointerEvents:'none',
        }}>
          {uiToast}
        </div>
      )}
      <style>{`@keyframes _fadeIn{from{opacity:0;transform:translateX(-50%) translateY(8px)}to{opacity:1;transform:translateX(-50%)}}`}</style>

      {/* Viewing the notice never grants permission to send an image. */}
      <ConsentModal
        open={showPrivacy}
        lang={store.language}
        onClose={() => setShowPrivacy(false)}
      />

      {/* Main layout */}
      {/* minHeight fallback: 100vh for old browsers, 100dvh for iOS Safari
          (dvh = Dynamic Viewport Height, accounts for collapsible URL bar) */}
      <div style={{ minHeight:'100dvh', background:'var(--c-bg)' }}>

        {/* ── Nav ─────────────────────────────────────────────── */}
        <nav style={{ background:'#0a0f13', borderBottom:'1px solid rgba(255,255,255,.1)', padding:'0 .75rem', height:60, display:'flex', alignItems:'center', gap:8, position:'sticky', top:0, zIndex:100, backdropFilter:'blur(8px)' }}>
          {/* Hamburger — only visible on mobile via CSS */}
          {store.consentGiven && (
            <button
              className="cobb-hamburger"
              onClick={() => setSidebarOpen(o => !o)}
              aria-label={store.language === 'tr' ? 'Menü' : store.language === 'ar' ? 'القائمة' : 'Menu'}
              aria-expanded={sidebarOpen}
              aria-controls="main-sidebar"
              style={{ width:36, height:36, border:'1px solid rgba(255,255,255,.15)', borderRadius:8, background:'transparent', color:'#7a8fa0', fontSize:20, cursor:'pointer', flexShrink:0, alignItems:'center', justifyContent:'center' }}
            >☰</button>
          )}
          <CobbAILogo width={30} height={30} />
          <span style={{ fontSize:17, fontWeight:800 }}>CobbAI</span>
          <span className="cobb-aichip" style={{ fontSize:11, padding:'2px 8px', background:'rgba(0,200,83,.1)', border:'1px solid rgba(0,200,83,.25)', borderRadius:20, color:'#00c853' }}>{t.aiChip}</span>
          <div style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:4 }}>
            {(['tr','en','ar'] as const).map(l => (
              <button key={l} onClick={() => store.setLanguage(l)} style={{ padding:'4px 9px', border: store.language===l ? '2px solid #00c853' : '2px solid rgba(255,255,255,.15)', borderRadius:20, background:'transparent', color: store.language===l ? '#00c853' : '#7a8fa0', fontSize:12, fontWeight:700, cursor:'pointer' }}>
                {l.toUpperCase()}
              </button>
            ))}
            <button onClick={store.toggleTheme} style={{ width:32, height:32, border:'1px solid rgba(255,255,255,.15)', borderRadius:8, background:'transparent', color:'#7a8fa0', fontSize:15, cursor:'pointer' }}>
              {store.lightMode ? '☀️' : '🌙'}
            </button>
          </div>
        </nav>

        {store.consentGiven && (
          <>
            {/* ── Sidebar (desktop: always visible · mobile: hamburger drawer) ── */}
            <Sidebar
              modality={store.modality}
              lang={store.language}
              labels={sidebarLabels}
              exLang={store.language}
              onSwitchModality={m => { store.setModality(m); }}
              open={sidebarOpen}
              onClose={() => setSidebarOpen(false)}
            />

            {/* ── Mobile modality tab bar — hidden on desktop via CSS ── */}
            <div className="cobb-mobile-tabs" style={{ gap:8, padding:'8px 12px', background:'#090e12', borderBottom:'1px solid rgba(255,255,255,.08)', position:'sticky', top:60, zIndex:49 }}>
              {(['spine','foot'] as const).map(m => {
                const active = store.modality === m;
                const col = m === 'spine' ? '#00c853' : '#2196f3';
                return (
                  <button key={m} onClick={() => store.setModality(m)} style={{
                    flex:1, padding:'9px 8px', border:`1px solid ${active ? col : 'rgba(255,255,255,.12)'}`,
                    borderRadius:8, background: active ? `${col}18` : 'transparent',
                    color: active ? col : '#7a8fa0', fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit',
                  }}>
                    {m === 'spine' ? `🦴 ${sidebarLabels.dn1}` : `🦶 ${sidebarLabels.dn2}`}
                  </button>
                );
              })}
            </div>

            {/* ── Page content ──────────────────────────────────── */}
            {/* cobb-content class: margin-inline-start 210px desktop, 0 mobile via CSS */}
            <div className="cobb-content" style={{ minWidth:0 }}>

              {/* Hero */}
              <section style={{ maxWidth:'100%', padding:'1rem', display:'flex', alignItems:'center', gap:'1.5rem' }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:10, fontWeight:700, letterSpacing:'1.2px', color:'#00c853', opacity:.75, marginBottom:4 }}>{t.forDoctors}</div>
                  <h1 style={{ fontSize:'clamp(1.5rem,4vw,2rem)', fontWeight:700, lineHeight:1.2, marginBottom:'.5rem' }}
                    dangerouslySetInnerHTML={{ __html: store.modality==='spine' ? t.titleS : t.titleF }}/>
                  <p style={{ fontSize:17, color:'var(--c-muted)', maxWidth:560 }}>{store.modality==='spine' ? localText.hint : t.subF}</p>
                </div>
              </section>

              <WorkflowGuide lang={language} hasImage={!!store.loadedImage}
                hasResult={showResult || manualCobb !== null || (showLocal&&!!detected)}
                onNewPatient={() => {
                  if ((store.loadedImage || store.patientCode || store.patientAge || store.patientGender || store.doctorNotes || isPreproc)
                    && !window.confirm(workflow.newPatientConfirm)) return;
                  uploadIdRef.current = null;
                  cancelAnalysis();
                  store.resetAll();
                  if (fileRef.current) fileRef.current.value = '';
                }}
              />

              <ProjectControls lang={language} image={store.loadedImage} workspace={store.manualWorkspace}
                code={store.patientCode} date={store.examDate} age={store.patientAge} gender={store.patientGender} notes={store.doctorNotes}
                brightness={controls.brightness} contrast={controls.contrast} inverted={controls.inverted}
                enabled={store.modality==='spine'} busy={isAnalyzing||isPreproc} onOpen={handleProjectFile} loadError={projectError}/>

              {/* Patient bar */}
              <PatientBar
                lang={store.language}
                age={store.patientAge} gender={store.patientGender}
                code={store.patientCode} date={store.examDate}
                onCodeChange={code=>store.setEncounter(code,store.examDate)}
                onDateChange={date=>store.setEncounter(store.patientCode,date)}
                onAgeChange={v => store.setPatient(v, store.patientGender)}
                onGenderChange={v => store.setPatient(store.patientAge, v)}
              />

              {store.modality==='spine'&&<ClinicalReview
                key={scope} measurement={JSON.stringify([clinicalSource,clinicalAngle])}
                age={store.patientAge} sex={store.patientGender}
                image={store.loadedImage? `data:${store.loadedImage.mimeType};base64,${store.loadedImage.base64}`:undefined}
                angle={clinicalAngle}
              />}

              {/* Tool grid */}
              <div className="measurement-grid" style={{ maxWidth:'100%', margin:'.75rem 0 0', padding:'0 1rem', display:'grid', gridTemplateColumns:'minmax(0, 1fr) minmax(0, 1fr)', gap:12 }}>

                {/* ── Upload panel ──────────────────────────────── */}
                <div style={{ background:'#0e1419', border:'1px solid rgba(255,255,255,.12)', borderRadius:12, padding:'1.5rem', minHeight:520, display:'flex', flexDirection:'column', transition:'border-color .2s, box-shadow .2s' }}>
                  <div style={{ fontSize:10, letterSpacing:'1.5px', color:'#7a8fa0', fontWeight:700, marginBottom:'1rem', display:'flex', alignItems:'center', gap:6 }}>
                    {store.modality==='spine' ? t.upLblS : t.upLblF}
                    <span style={{ flex:1, height:1, background:'rgba(255,255,255,.12)' }}/>
                    {store.loadedImage&&!isManualMode&&<button className="workflow-secondary"
                      disabled={isPreproc||isAnalyzing} onClick={()=>fileRef.current?.click()}>
                      {isPreproc?workflow.preparing:t.changBtn}
                    </button>}
                  </div>

                  {!store.loadedImage ? (
                    <button type="button" className="upload-target" disabled={isPreproc}
                      aria-label={workflow.upload} aria-busy={isPreproc}
                      onDrop={e => { e.preventDefault(); e.stopPropagation(); const f=e.dataTransfer.files[0]; if(f) handleFile(f); }}
                      onDragOver={e => e.preventDefault()}
                      onClick={() => fileRef.current?.click()}
                      style={{ flex:1, border:'2px dashed rgba(255,255,255,.2)', borderRadius:10, minHeight:420, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:12, cursor:'pointer', padding:'1.5rem', transition:'border-color .2s' }}
                      onMouseEnter={e=>{e.currentTarget.style.borderColor=store.modality==='spine'?'#00c853':'#2196f3';}}
                      onMouseLeave={e=>{e.currentTarget.style.borderColor='rgba(255,255,255,.2)';}}
                    >
                      <div style={{ fontSize:26, opacity:.5 }}>{store.modality==='spine' ? t.uIcoS : t.uIcoF}</div>
                      <div style={{ fontSize:18, fontWeight:600 }}>{isPreproc ? workflow.preparing : workflow.upload}</div>
                      <div style={{ fontSize:14, color:'#7a8fa0', textAlign:'center', lineHeight:1.5 }}>{store.modality==='spine' ? t.uHintS : t.uHintF}</div>
                      <span className="workflow-hint">{workflow.uploadHint}</span>
                      <span className="workflow-hint">{language==='tr'?'Panodaki görüntüyü yapıştırın':language==='ar'?'الصق صورة من الحافظة':'Paste an image'} · Ctrl / ⌘ + V</span>
                    </button>
                  ) : (
                    /* Image viewer — constrained height so tall portrait X-rays don't dominate */
                    <div style={{ position:'relative', background:'#0a0e12', borderRadius:10, overflow:'auto', lineHeight:0, maxHeight:isManualMode?undefined:'min(540px,62vh)' }}>
                      {/* AI Loading overlay — shown while analyzing */}
                      {isAnalyzing && <AILoadingScreen lang={store.language} modality={store.modality} />}

                      {/* ── AdvancedManualTool (zero-API) ── */}
                      {isManualMode ? (
                        <div style={{ width:'100%', minHeight:680,lineHeight:1.5 }}>
                          <SafeSuspense fallback={<Spinner />}>
                            <AdvancedManualTool
                              key={store.imageRevision}
                              imageSrc={`data:${store.loadedImage.mimeType};base64,${store.loadedImage.base64}`}
                              naturalW={store.loadedImage.naturalWidth}
                              naturalH={store.loadedImage.naturalHeight}
                              lang={store.language}
                              brightness={controls.brightness}
                              contrast={controls.contrast}
                              workspace={store.manualWorkspace} onWorkspaceChange={store.setManualWorkspace}
                              inverted={controls.inverted} onInvert={()=>store.setControls({inverted:!controls.inverted})}
                              onReport={snapshot=>{setManualReportSnapshot(snapshot);store.setShowReport(true);}}
                              onCobbMeasured={(cobb) => setManualCobb(cobb)}
                              onClose={() => { setIsManualMode(false); setManualCobb(null); }}
                            />
                          </SafeSuspense>
                        </div>
                      ) : (
                        /* Zoom wrapper — width% changes zoom level; no minWidth so zoom-out works */
                        <div style={{
                          position:'relative',
                          width: `${controls.zoom * 100}%`,
                          margin:'0 auto',
                          transition:'width .18s ease',
                          lineHeight:0,
                        }}>
                          <img
                            ref={imgRef}
                            src={`data:${store.loadedImage.mimeType};base64,${store.loadedImage.base64}`}
                            alt="X-ray" id="main-xray-img"
                            draggable={false}
                            style={{ width:'100%', display:'block', background:'#111', filter: imgFilter, opacity: isAnalyzing ? 0.3 : 1, transition: 'opacity .2s', userSelect:'none' }}
                          />
                          {showLocal&&detected&&controls.showOverlay&&<LocalOverlay detection={detected}
                            image={store.loadedImage} opacity={controls.overlayOpacity} labels={controls.showVertebraLabels} lang={language}/>}
                          {store.processedSpine && controls.showOverlay && (
                            <SafeSuspense fallback={null}>
                              <CobbOverlay
                                id="overlay-canvas"
                                result={store.processedSpine}
                                naturalW={store.loadedImage.naturalWidth}
                                naturalH={store.loadedImage.naturalHeight}
                                overlayOpacity={controls.overlayOpacity}
                                lang={store.language}
                                showVertebraLabels={controls.showVertebraLabels}
                                showApexLabel={controls.showApexLabel}
                                style={{ position:'absolute', top:0, left:0, width:'100%', height:'100%', pointerEvents:'none' }}
                              />
                            </SafeSuspense>
                          )}
                          {/* Zoom indicator */}
                          {controls.zoom !== 1 && (
                            <div style={{ position:'absolute', bottom:8, right:8, fontSize:12, padding:'4px 8px', background:'rgba(0,0,0,.82)', border:'1px solid rgba(255,255,255,.22)', borderRadius:4, color:'#00c853', zIndex:9 }}>
                              🔍 {Math.round(controls.zoom * 100)}%
                            </div>
                          )}
                        </div>
                      )}

                      {/* Quality hint */}
                      {store.qualityReport && store.qualityReport.score !== 'good' && (
                        <div style={{ position:isManualMode?'static':'absolute', bottom:8, left:8, lineHeight:1.4, fontSize:12, padding:'4px 8px', background:'rgba(0,0,0,.8)', borderRadius:4, color: store.qualityReport.score==='poor'?'#f0a045':'#e05555' }}>
                          ⚠️ {store.qualityReport.score==='poor'
                            ? (store.language==='ar' ? 'جودة منخفضة' : store.language==='en' ? 'Poor quality' : 'Kalite yetersiz')
                            : (store.language==='ar' ? 'جودة غير مقبولة' : store.language==='en' ? 'Unacceptable quality' : 'Kalite kabul edilemez')}
                        </div>
                      )}
                    </div>
                  )}

                  <input id="xray-upload" ref={fileRef} type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" aria-label={workflow.upload}
                    style={{ display:'none' }} onChange={e => {
                      const f = e.target.files?.[0]; e.target.value = ''; if (f) handleFile(f);
                    }} />
                  {replacementError&&<p role="alert" className="archive-error">{replacementError}</p>}
                  {store.loadedImage && <p className="image-summary">✓ {workflow.ready} · {store.loadedImage.filename} · {store.loadedImage.naturalWidth} × {store.loadedImage.naturalHeight} px</p>}
                  {stacked&&localPanel}

                  {/* Legend */}
                  {showResult && (
                    <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginTop:8, padding:'9px 13px', background:'#141c23', borderRadius:7, fontSize:12 }}>
                      {[{col:'#00c853',lbl:t.leg1},{col:'#e53935',lbl:t.leg2},
                        ...(store.modality==='foot'?[{col:'#2196f3',lbl:t.leg3},{col:'#ff9f43',lbl:t.leg4}]:[])]
                        .map((l,i)=>(
                          <span key={i} style={{ display:'flex', alignItems:'center', gap:6, color:'#7a8fa0' }}>
                            <span style={{ width:18, height:3, borderRadius:2, background:l.col, display:'inline-block' }}/>
                            {l.lbl}
                          </span>
                        ))}
                    </div>
                  )}

                  {/* Image controls */}
                  {store.loadedImage && !isManualMode && (
                    <ImageControls
                      lang={store.language}
                      showOverlay={controls.showOverlay}
                      // Fix #2: Pass controlled values so sliders sync with store
                      brightnessValue={controls.brightness}
                      contrastValue={controls.contrast}
                      opacityValue={controls.overlayOpacity}
                      zoomValue={controls.zoom}
                      onBrightnessChange={v => store.setControls({ brightness:v })}
                      onContrastChange={v   => store.setControls({ contrast:v })}
                      onOpacityChange={v    => store.setControls({ overlayOpacity:v })}
                      onZoomIn={()  => store.setControls({ zoom: Math.min(4, controls.zoom+0.2) })}
                      onZoomOut={() => store.setControls({ zoom: Math.max(0.5, controls.zoom-0.2) })}
                      onResetZoom={() => store.setControls({ zoom:1 })}
                      onToggleOverlay={() => store.setControls({ showOverlay:!controls.showOverlay })}
                      onToggleVertebraLabels={() => store.setControls({ showVertebraLabels:!controls.showVertebraLabels })}
                      onToggleApexLabel={() => store.setControls({ showApexLabel:!controls.showApexLabel })}
                      showVertebraLabels={controls.showVertebraLabels}
                      showApexLabel={controls.showApexLabel}
                      // Fix #1: Real auto-enhance based on qualityReport + toast notification
                      onAutoEnhance={() => {
                        const q = store.qualityReport;
                        const lowContrast = !q || q.contrastRatio < 0.18
                          || q.issues.some(i => i.toLowerCase().includes('contrast'));
                        const dark = q ? q.meanLuminance < 95 : false;
                        store.setControls({
                          brightness: dark ? 18 : 6,
                          contrast:   lowContrast ? 145 : 125,
                        });
                        const msg = store.language === 'tr'
                          ? `✨ Oto geliştirme uygulandı (parlaklık ${dark?18:6}, kontrast ${lowContrast?145:125}%)`
                          : store.language === 'ar'
                          ? `✨ تم تطبيق التحسين التلقائي (سطوع ${dark?18:6}, تباين ${lowContrast?145:125}%)`
                          : `✨ Auto enhancement applied (brightness ${dark?18:6}, contrast ${lowContrast?145:125}%)`;
                        setUiToast(msg);
                        setTimeout(() => setUiToast(null), 2000);
                      }}
                      onReset={store.resetControls}
                      onExportPNG={exportPNG}
                    />
                  )}

                  {/* Analyze buttons */}
                  {store.loadedImage && !isManualMode && !store.showCorrection && (
                    <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:'.85rem' }}>
                      {store.modality === 'spine' && !isAnalyzing && <>
                        <button className="workflow-secondary" onClick={openManualTool}>{workflow.manual}</button>
                        <p className="workflow-hint">{workflow.manualHint}</p>
                      </>}
                      {store.modality==='spine'&&<p className="workflow-hint" style={{marginTop:10}}><strong>{localText.cloud}</strong><br/>{localText.cloudHint}</p>}
                      <div style={{ background:'#0e1419', border:'1px solid rgba(255,255,255,.15)', borderRadius:8, padding:'14px 16px', display:'flex', alignItems:'flex-start', gap:12 }}>
                        <input type="checkbox"
                          checked={kvkkAccepted}
                          aria-label={workflow.consent}
                          onChange={e=>setOnlineConsent(e.target.checked?scope:null)}
                          aria-describedby="cloud-consent-text"
                          id="kvkk-btn"
                          style={{ width:24, height:24, minWidth:24, accentColor:'var(--c-green)', cursor:'pointer', marginTop:3 }}
                        />
                        <div style={{ fontSize:14, color:'#7a8fa0', lineHeight:1.6, flex:1 }}>
                          <button style={{ color:'var(--c-green)', background:'none', border:0, font:'inherit', cursor:'pointer', textDecoration:'underline', fontWeight:600 }}
                            onClick={() => setShowPrivacy(true)}>{t.kvLink}</button>
                          <label id="cloud-consent-text" htmlFor="kvkk-btn" style={{display:'block',color:'#bcd0dc'}}>{t.kvPost}</label>
                        </div>
                      </div>
                      {!kvkkAccepted && store.modality==='foot' && (
                        <div style={{ padding:'8px 12px', background:'rgba(240,160,69,.08)', border:'1px solid rgba(240,160,69,.3)', borderRadius:8, color:'#f0a045', fontSize:13, marginBottom:4 }}>
                          ⚠️ {store.language==='tr' ? 'Analiz için KVKK/onam kutusunu işaretleyin.' : store.language==='ar' ? 'يرجى قبول الموافقة لبدء التحليل.' : 'Please accept the consent checkbox to start analysis.'}
                        </div>
                      )}
                      <button
                        onClick={() => handleAnalyzeClick(false)}
                        disabled={!canAnalyze || isAnalyzing || !kvkkAccepted || cooldownSec > 0}
                        aria-busy={isAnalyzing}
                        aria-label={isAnalyzing ? t.loadTxt : undefined}
                        style={{
                          padding:'17px', fontSize:18, fontWeight:700, border:'none', borderRadius:10,
                          cursor: canAnalyze && !isAnalyzing && kvkkAccepted && cooldownSec === 0 ? 'pointer' : 'not-allowed',
                          fontFamily:'inherit', minHeight:54, display:'flex', alignItems:'center', justifyContent:'center', gap:10,
                          background: isAnalyzing ? '#0a2a18' : cooldownSec > 0 ? '#1a2414' : (canAnalyze && kvkkAccepted) ? '#00c853' : '#1a2e26',
                          color: isAnalyzing ? '#00c853' : cooldownSec > 0 ? '#4a7a4a' : (canAnalyze && kvkkAccepted) ? '#000' : '#7a8fa0',
                          transition: 'all .12s',
                          transform: analyzeBtnPressed && !isAnalyzing ? 'scale(0.96) translateY(2px)' : 'none',
                          boxShadow: isAnalyzing
                            ? '0 0 0 4px rgba(0,200,83,.12), 0 0 24px rgba(0,200,83,.18)'
                            : analyzeBtnPressed ? '0 2px 8px rgba(0,200,83,.12)' : (canAnalyze && kvkkAccepted && cooldownSec === 0) ? '0 8px 22px rgba(0,200,83,.18)' : 'none',
                          position: 'relative', overflow: 'hidden',
                        }}
                      >
                        {/* Shimmer strip during analysis */}
                        {isAnalyzing && (
                          <div style={{ position:'absolute', inset:0, background:'linear-gradient(90deg,transparent,rgba(0,200,83,.12),transparent)', backgroundSize:'200% 100%', animation:'_shimmer 1.4s ease infinite' }} />
                        )}
                        <style>{`@keyframes _shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`}</style>
                        {isAnalyzing ? (
<>
                            <div style={{ width:20, height:20, border:'3px solid rgba(0,200,83,.2)', borderTopColor:'#00c853', borderRadius:'50%', animation:'_spin .75s linear infinite', flexShrink:0 }}/>
                            {store.language==='tr'?'Görüntü AI ile analiz ediliyor…':store.language==='ar'?'جارٍ التحليل…':'Analyzing with AI…'}
                          </>
                        ) : cooldownSec > 0
                          ? `⏳ ${cooldownSec}s`
                          : (store.modality==='spine' ? t.abtnS : t.abtnF)}
                      </button>
                      {isAnalyzing && <button className="workflow-secondary" onClick={cancelAnalysis}>{workflow.cancel}</button>}
                      {/* Post-analysis action row */}
                      {(store.spineResult || store.footResult) && !isAnalyzing && (
                        <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                          {/* Manual correction — primary action when AI lines are wrong */}
                          {canEditSpine && (
                            <button
                              onClick={() => {setSelectedCurveIdx(0);store.setShowCorrection(true);}}
                              style={{ padding:'8px 14px', background:'rgba(0,229,255,.08)', border:'1px solid rgba(0,229,255,.35)', borderRadius:8, color:'#00e5ff', fontSize:12, cursor:'pointer', fontFamily:'inherit', fontWeight:700 }}>
                              ✏️ {store.language==='tr'?'Endplate Düzenle':store.language==='ar'?'تحرير':'Edit Endplates'}
                            </button>
                          )}
                          {cooldownSec === 0 && (
                            <button onClick={() => handleAnalyzeClick(true)}
                              style={{ padding:'8px', background:'transparent', border:'1px solid rgba(255,255,255,.12)', borderRadius:8, color:'#7a8fa0', fontSize:12, cursor:'pointer', fontFamily:'inherit' }}>
                              🔄 {store.language==='tr'?'Yeniden Analiz':store.language==='ar'?'إعادة التحليل':'Re-analyze'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* ── Result panel ──────────────────────────────── */}
                <div style={{ background:'#0e1419', border:'1px solid rgba(255,255,255,.12)', borderRadius:12, padding:'1.5rem',
                  minHeight:showLocal?0:520, alignSelf:showLocal?'start':'stretch',
                  display:stacked&&showLocal&&!store.analyzeError?'none':'flex', flexDirection:'column' }}>
                  <div style={{ fontSize:10, letterSpacing:'1.5px', color:'#7a8fa0', fontWeight:700, marginBottom:'1rem', display:'flex', alignItems:'center', justifyContent:'space-between', gap:6 }}>
                    <span style={{ display:'flex', alignItems:'center', gap:6 }}>
                      {t.resLbl}
                      <span style={{ flex:1, height:1, background:'rgba(255,255,255,.12)', display:'inline-block', width:40 }}/>
                    </span>
                    {showResult && !store.showCorrection && (
                      <div style={{ display:'flex', gap:5 }}>
                        <IcoBtn title="PDF Rapor" onClick={() => {setManualReportSnapshot(null);store.setShowReport(true);}}>📋</IcoBtn>
                        <IcoBtn title="Geçmiş" onClick={() => store.setShowHistory(!store.showHistory)}>🕐</IcoBtn>
                        <IcoBtn title="Validation Dashboard" onClick={() => setShowValidation(v => !v)}>📊</IcoBtn>
                        <IcoBtn title="Karşılaştır" onClick={() => store.setShowComparison(!store.showComparison)}>🔄</IcoBtn>
                        {canEditSpine && <IcoBtn title="Endplate Düzenle" onClick={() => {setSelectedCurveIdx(0);store.setShowCorrection(true);}}>✏️</IcoBtn>}
                      </div>
                    )}
                  </div>

                  {isAnalyzing && <Spinner label={t.loadTxt} />}

                  {!isManualMode && store.analyzeError && (
                    <div role="alert" style={{ padding:'1rem', background:'rgba(224,85,85,.08)', border:'1px solid rgba(224,85,85,.3)', borderRadius:8, color:'#e05555', fontSize:14, lineHeight:1.6, marginBottom:8 }}>
                      ⚠ {store.analyzeError}
                      {store.loadedImage && <><br/><button disabled={!canAnalyze || !kvkkAccepted || cooldownSec > 0} onClick={() => handleAnalyzeClick(true)} className="workflow-secondary">{workflow.retry}</button></>}
                    </div>
                  )}

                  {!stacked&&localPanel}
                  {manualCobb !== null && isManualMode && (
                    <div className="workflow-guide" role="status">
                      <h2 style={{ fontSize:16 }}>{localActive?localText.source:workflow.manualResult}</h2>
                      {localActive&&<p>{localText.review}</p>}
                      {localActive?.localReview&&<p className="local-review"><strong>{localText.warningSource}</strong> · {localText[localActive.localReview]}</p>}
                      <p style={{ fontSize:36, fontWeight:800, color:localActive?.localReview?'var(--c-orange)':'var(--c-green)' }}>{manualCobb}°</p>
                      <p className="workflow-hint">{workflow.manualReview}</p>
                      <p className="workflow-hint">{projectText.unsaved}</p>
                    </div>
                  )}

                  {!isAnalyzing && !showResult && !showLocal && (!store.analyzeError || isManualMode) && manualCobb === null && (
                    <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:10, color:'#4a5a6a', fontSize:14 }}>
                      <svg width="52" height="52" viewBox="0 0 52 52" fill="none" style={{ opacity:.3 }}><rect x="16" y="4" width="20" height="44" rx="3" stroke="currentColor" strokeWidth="1.5"/><line x1="26" y1="4" x2="26" y2="48" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 3"/><path d="M22 15 Q26 20 30 15" stroke="currentColor" strokeWidth="1.5" fill="none"/><path d="M19 26 Q26 33 33 26" stroke="currentColor" strokeWidth="1.5" fill="none"/></svg>
                      <h2 style={{ fontSize:18, color:'var(--c-text)', textAlign:'center' }}>{store.loadedImage ? workflow.nextTitle : workflow.emptyTitle}</h2>
                      <p className="workflow-hint" style={{ textAlign:'center', maxWidth:360 }}>{store.modality==='spine' ? (store.loadedImage?workflow.manualHint:localText.hint) : store.loadedImage ? workflow.nextHint : workflow.emptyHint}</p>
                      {!store.loadedImage && <button className="workflow-secondary" disabled={isPreproc} onClick={() => fileRef.current?.click()}>{workflow.upload}</button>}
                    </div>
                  )}

                  {/* Manual correction panel — curveIndex-aware */}
                  {store.showCorrection && store.processedSpine && store.loadedImage && (
                    <SafeSuspense fallback={<Spinner />}>
                      <ManualCorrectionPanel key={selectedCurveIdx}
                        processedResult={store.processedSpine}
                        curveIndex={selectedCurveIdx}
                        naturalW={store.loadedImage.naturalWidth}
                        naturalH={store.loadedImage.naturalHeight}
                        imageSrc={`data:${store.loadedImage.mimeType};base64,${store.loadedImage.base64}`}
                        lang={store.language}
                        onSave={({ upper, lower, cobb }) => {
                          if (!store.spineResult) return;
                          const idx = selectedCurveIdx;
                          const updated = {
                            ...store.spineResult,
                            curves: store.spineResult.curves.map((c, i) =>
                              i === idx
                                ? { ...c, upper_line:upper, lower_line:lower, upper_corners:undefined, lower_corners:undefined, upper_slope_deg:undefined, lower_slope_deg:undefined, severity:classifyCobb(cobb), cobb_angle:cobb, manually_corrected:true, correction_timestamp: new Date().toISOString() }
                                : c  // other curves unchanged
                            ),
                          };
                          store.setSpineResult(updated, processSpineResult(updated, store.language, store.patientAge, store.patientGender, store.risserStage, store.loadedImage??undefined), store.validationOutcome);
                          store.setShowCorrection(false);
                        }}
                        onCancel={() => store.setShowCorrection(false)}
                      />
                    </SafeSuspense>
                  )}

                  {/* Spine results */}
                  {showResult && !store.showCorrection && !isAnalyzing && <button className="workflow-secondary" style={{ marginBottom:12 }} onClick={() => {setManualReportSnapshot(null);store.setShowReport(true);}}>{workflow.report}</button>}
                  {hasSpine && !store.showCorrection && (
                    <SafeSuspense fallback={<Spinner />}>
                      <SpineResults
                        processed={store.processedSpine!}
                        raw={store.spineResult!}
                        lang={store.language}
                        t={t}
                        patientAge={store.patientAge}
                        patientGender={store.patientGender}
                        risserStage={store.risserStage}
                        notes={store.doctorNotes}
                        onNotesChange={store.setDoctorNotes}
                        onEditLines={(curveIdx) => { setSelectedCurveIdx(curveIdx); store.setShowCorrection(true); }}
                      />
                    </SafeSuspense>
                  )}

                  {/* Surgimap-Lite clinical panel — spine only, no extra API */}
                  {hasSpine && !store.showCorrection && store.processedSpine && (
                    <SafeSuspense fallback={null}>
                      <SurgimapLitePanel
                        processed={store.processedSpine}
                        lang={store.language}
                        onEditCurve={(idx) => { setSelectedCurveIdx(idx); store.setShowCorrection(true); }}
                      />
                    </SafeSuspense>
                  )}

                  {/* Foot results */}
                  {hasFoot && (
                    <SafeSuspense fallback={<Spinner />}>
                      <FootResults result={store.footResult!} lang={store.language} />
                    </SafeSuspense>
                  )}
                </div>
              </div>

              {/* Comparison panel */}
              <StudyArchive lang={language} code={store.patientCode} date={store.examDate}
                image={store.loadedImage} draft={studyDraft} busy={isAnalyzing||isPreproc||store.showCorrection}/>

              {store.showComparison && !isManualMode && !store.showCorrection && (
                <div style={{ maxWidth:'100%', margin:'.75rem 0 0', padding:'0 1rem' }}>
                  <div style={{ background:'#0e1419', border:'1px solid rgba(255,255,255,.12)', borderRadius:12, padding:'1.25rem' }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
                      <h2 style={{ fontSize:18, fontWeight:700 }}>🔄 {store.language==='tr'?'Önceki X-Ray ile Karşılaştırma':store.language==='ar'?'المقارنة مع الأشعة السابقة':'Previous X-Ray Comparison'}</h2>
                      <button onClick={() => store.setShowComparison(false)} style={{ background:'none', border:'none', color:'#7a8fa0', fontSize:18, cursor:'pointer' }}>✕</button>
                    </div>
                    <SafeSuspense fallback={<Spinner />}>
                      <ComparisonPanel
                        modality={store.modality}
                        currentSpine={store.processedSpine ? {...store.processedSpine.raw,curves:store.processedSpine.processedCurves} : null}
                        requiresReview={store.processedSpine?.processedCurves[0]?.validation.isConsistent===false}
                        currentFoot={store.footResult}
                        lang={store.language} t={t}
                        consentGiven={store.consentGiven&&kvkkAccepted}
                        patientAge={store.patientAge}
                        patientGender={store.patientGender}
                      />
                    </SafeSuspense>
                  </div>
                </div>
              )}

              {/* Tracking panel */}
              {store.showHistory && (
                <div style={{ maxWidth:'100%', margin:'.75rem 0 0', padding:'0 1rem' }}>
                  <div style={{ background:'#0e1419', border:'1px solid rgba(255,255,255,.12)', borderRadius:12, padding:'1.25rem' }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
                      <h2 style={{ fontSize:18, fontWeight:700 }}>📈 {store.language==='tr'?'Eski cihaz kayıtları':store.language==='ar'?'سجلات الجهاز القديمة':'Legacy device records'}</h2>
                      <button onClick={() => store.setShowHistory(false)} style={{ background:'none', border:'none', color:'#7a8fa0', fontSize:18, cursor:'pointer' }}>✕</button>
                    </div>
                    <SafeSuspense fallback={<Spinner />}>
                      <TrackingPanel modality={store.modality} lang={store.language} />
                    </SafeSuspense>
                  </div>
                </div>
              )}

              {/* Validation Dashboard */}
              {showValidation && (
                <div style={{ maxWidth:'100%', margin:'.75rem 0 0', padding:'0 1rem' }}>
                  <div style={{ background:'#0e1419', border:'1px solid rgba(255,255,255,.12)', borderRadius:12, overflow:'hidden' }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 20px', borderBottom:'1px solid rgba(255,255,255,.08)' }}>
                      <span style={{ fontSize:16, fontWeight:700 }}>📊 Clinical Validation Dashboard</span>
                      <button onClick={() => setShowValidation(false)} style={{ background:'none', border:'none', color:'#7a8fa0', fontSize:18, cursor:'pointer' }}>✕</button>
                    </div>
                    <SafeSuspense fallback={<Spinner />}>
                      <ValidationDashboard lang={store.language} />
                    </SafeSuspense>
                  </div>
                </div>
              )}

              {/* Exercise links */}
              <div style={{ maxWidth:'100%', margin:'.75rem 0 0', padding:'0 1rem 2.5rem', display:'flex', gap:8, flexWrap:'wrap' }}>
                {[
                  { href:'/?care=exercise', ico:'🧘', title:t.es1, sub:t.es2 },
                  { href:`/exercises/flatfoot-exercises.html?lang=${store.language}`,  ico:'👟', title:t.ef1, sub:t.ef2 },
                ].map((l,i) => (
                  <a key={i} href={l.href} target="_blank" rel="noreferrer" style={{ flex:1, minWidth:200, background:'#0e1419', border:'1px solid rgba(255,255,255,.12)', borderRadius:12, padding:'15px 16px', textDecoration:'none', display:'flex', alignItems:'center', gap:12, transition:'border-color .2s' }}
                    onMouseEnter={e=>(e.currentTarget.style.borderColor='rgba(255,255,255,.3)')}
                    onMouseLeave={e=>(e.currentTarget.style.borderColor='rgba(255,255,255,.12)')}>
                    <span style={{ fontSize:24 }}>{l.ico}</span>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:15, fontWeight:600, color:'#eef2f7', marginBottom:2 }}>{l.title}</div>
                      <div style={{ fontSize:13, color:'#7a8fa0' }}>{l.sub}</div>
                    </div>
                    <span style={{ color:'#7a8fa0', fontSize:18 }}>→</span>
                  </a>
                ))}
              </div>

              {/* Footer + Privacy Controls */}
              <footer style={{ borderTop:'1px solid rgba(255,255,255,.08)', padding:'1.25rem 1rem', textAlign:'center' }}>
                <p style={{ fontSize:13, color:'#7a8fa0', marginBottom:8 }}>{t.footerTxt}</p>
                <div style={{ display:'flex', justifyContent:'center', gap:8, flexWrap:'wrap' }}>
                  <button onClick={() => setShowPrivacy(!showPrivacy)} style={{ padding:'4px 10px', background:'transparent', border:'1px solid rgba(255,255,255,.1)', borderRadius:20, color:'#4a5a6a', fontSize:11, cursor:'pointer' }}>
                    🔒 {store.language==='tr'?'Gizlilik':store.language==='ar'?'الخصوصية':'Privacy'}
                  </button>
                  <button onClick={() => { clearAllCache(); alert(store.language==='tr'?'AI önbelleği temizlendi.':'AI cache cleared.'); }} style={{ padding:'4px 10px', background:'transparent', border:'1px solid rgba(255,255,255,.1)', borderRadius:20, color:'#4a5a6a', fontSize:11, cursor:'pointer' }}>
                    🗑 {store.language==='tr'?'AI Önbelleğini Temizle':'Clear AI Cache'}
                  </button>
                  <button onClick={() => { clearTrackingHistory(); alert(store.language==='tr'?'Takip geçmişi silindi.':store.language==='ar'?'تم مسح سجل التتبع.':'History cleared.'); }} style={{ padding:'4px 10px', background:'transparent', border:'1px solid rgba(255,255,255,.1)', borderRadius:20, color:'#4a5a6a', fontSize:11, cursor:'pointer' }}>
                    🗑 {store.language==='tr'?'Geçmişi Sil':store.language==='ar'?'مسح السجل':'Clear History'}
                  </button>
                  <button onClick={() => { if(window.confirm(store.language==='tr'?'Tüm yerel veriler silinecek. Emin misiniz?':store.language==='ar'?'سيتم حذف جميع البيانات المحلية. هل أنت متأكد؟':'Delete all local data?')){ clearAllLocalData(); window.location.reload(); }}} style={{ padding:'4px 10px', background:'transparent', border:'1px solid rgba(224,85,85,.3)', borderRadius:20, color:'#e05555', fontSize:11, cursor:'pointer' }}>
                    ⚠ {store.language==='tr'?'Tüm Verileri Sil':store.language==='ar'?'حذف جميع البيانات':'Delete All Data'}
                  </button>
                </div>
                {showPrivacy && (
                  <div style={{ marginTop:12, padding:'12px 16px', background:'rgba(0,200,83,.05)', border:'1px solid rgba(0,200,83,.2)', borderRadius:8, fontSize:12, color:'#7a8fa0', textAlign:'left', lineHeight:1.7 }}>
                    <strong style={{ color:'#00c853' }}>🔒 {store.language==='tr'?'Veri Gizliliği':'Data Privacy'}</strong><br/>
                    {store.language==='tr'
                      ? 'Yerel otomatik ve manuel ölçümde görüntü cihazınızda kalır. Yalnızca onam verip çevrimiçi analizi başlatırsanız görüntü Google Gemini hizmetine gönderilir. Arşiv bu tarayıcıda tutulur.'
                      : 'Local measurements keep the image on your device. Only starting online analysis after consent sends it to Google Gemini. The archive stays in this browser.'}
                  </div>
                )}
              </footer>
            </div>
          </>
        )}
      </div>

      {/* Report modal */}
      <SafeSuspense fallback={null}>
        <ReportModal
          open={store.showReport}
          onClose={() => store.setShowReport(false)}
          modality={store.modality}
          validations={store.processedSpine?.processedCurves.map(c=>c.validation)}
          spineResult={store.processedSpine ? {
            ...store.processedSpine.raw,curves:store.processedSpine.processedCurves,
            measurement_confidence:store.processedSpine.isReliable?store.processedSpine.raw.measurement_confidence:'low',
            overall_description:store.processedSpine.overallDescription,
            treatment_plan:store.processedSpine.treatmentPlan,
            age_based_recommendation:store.processedSpine.ageBasedRecommendation,
            followup_plan:store.processedSpine.followupPlan,
            imaging_indications:store.processedSpine.imagingIndications,
          } : store.spineResult}
          footResult={store.footResult}
          patientAge={store.patientAge}
          patientGender={store.patientGender}
          patientCode={store.patientCode}
          examDate={store.examDate}
          manualMeasurements={manualReportSnapshot?completeManual:undefined}
          manualSnapshot={manualReportSnapshot??undefined}
          notes={store.doctorNotes}
          lang={store.language}
          t={t}
        />
      </SafeSuspense>
    </>
  );
};

const IcoBtn: React.FC<{ title:string; onClick:()=>void; children:React.ReactNode }> = ({ title, onClick, children }) => (
  <button title={title} onClick={onClick} style={{ background:'none', border:'1px solid rgba(255,255,255,.15)', borderRadius:6, color:'#7a8fa0', padding:'3px 8px', fontSize:13, cursor:'pointer' }}>
    {children}
  </button>
);

export default App;
