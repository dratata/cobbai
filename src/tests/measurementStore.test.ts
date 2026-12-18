import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONTROLS, selectCanAnalyze, useMeasurementStore } from '@/store/measurementStore';
import type { LoadedImage } from '@/types';

const image: LoadedImage = {
  base64: 'synthetic', originalBase64: '', mimeType: 'image/png',
  naturalWidth: 100, naturalHeight: 200, filename: 'synthetic.png',
};

describe('measurement context', () => {
  beforeEach(() => {
    useMeasurementStore.getState().resetAll();
    useMeasurementStore.setState({ modality:'spine', consentGiven:true });
  });

  it('clearing an old error keeps an active analysis active', () => {
    const s = useMeasurementStore.getState();
    s.setAnalyzing(true);
    s.setAnalyzeError(null);
    expect(useMeasurementStore.getState().isAnalyzing).toBe(true);
    s.setAnalyzeError('server error');
    expect(useMeasurementStore.getState().isAnalyzing).toBe(false);
  });

  it('cannot analyze while an image is being prepared', () => {
    const s = useMeasurementStore.getState();
    s.setLoadedImage(image);
    expect(selectCanAnalyze(useMeasurementStore.getState())).toBe(true);
    s.setPreprocessing(true);
    expect(selectCanAnalyze(useMeasurementStore.getState())).toBe(false);
  });

  it('new patient clears patient details, temporary history and all open measurement state', () => {
    useMeasurementStore.setState({
      loadedImage:image, isAnalyzing:true, isPreprocessing:true, patientAge:'15',
      patientGender:'female', risserStage:'2', doctorNotes:'old note',
      patientCode:'P-001',examDate:'2026-01-01',
      showHistory:true, showReport:true, showComparison:true,
      controls:{ ...DEFAULT_CONTROLS, zoom:3 },
    });
    useMeasurementStore.getState().resetAll();
    expect(useMeasurementStore.getState()).toMatchObject({
      loadedImage:null, isAnalyzing:false, isPreprocessing:false, patientAge:'',
      patientGender:'', risserStage:'', doctorNotes:'', history:[], validationOutcome:null,
      patientCode:'',
      showHistory:false, showReport:false, showComparison:false, controls:DEFAULT_CONTROLS,
    });
  });

  it('switching anatomy clears the previous image and panels', () => {
    useMeasurementStore.setState({ loadedImage:image, doctorNotes:'spine', showReport:true, isAnalyzing:true });
    useMeasurementStore.getState().setModality('foot');
    expect(useMeasurementStore.getState()).toMatchObject({ modality:'foot', loadedImage:null, doctorNotes:'', showReport:false, isAnalyzing:false });
  });

  it('selecting the active anatomy preserves the measurement', () => {
    useMeasurementStore.getState().setLoadedImage(image);
    useMeasurementStore.getState().setModality('spine');
    expect(useMeasurementStore.getState().loadedImage).toBe(image);
  });

  it('editing patient data invalidates results and preserves an omitted Risser stage', () => {
    useMeasurementStore.setState({ patientAge:'15', risserStage:'2', showReport:true, showComparison:true });
    useMeasurementStore.getState().setPatient('16', 'female');
    expect(useMeasurementStore.getState()).toMatchObject({
      patientAge:'16', patientGender:'female', risserStage:'2', spineResult:null,
      processedSpine:null, footResult:null, validationOutcome:null, showReport:false, showComparison:false,
    });
  });

  it('replacing an image resets viewing controls and old validation', () => {
    useMeasurementStore.setState({ controls:{ ...DEFAULT_CONTROLS, zoom:4 }, showHistory:true });
    useMeasurementStore.getState().setLoadedImage(image);
    expect(useMeasurementStore.getState()).toMatchObject({ controls:DEFAULT_CONTROLS, validationOutcome:null, showHistory:false });
  });
});
