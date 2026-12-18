import { beforeEach,describe,it,expect,vi } from 'vitest';
import {
  ARCHIVE_KEY,comparableStudies,measurementDelta,mergeStudies,parseArchive,readStudies,serializeArchive,
  studiesCsv,validateStudy,validStudyDate,writeStudies,type SavedStudy,
} from '@/lib/studyArchive';
import { clearAllLocalData } from '@/lib/imageCache';

function study(overrides:Partial<SavedStudy>={}):SavedStudy {
  return {id:'study-1',patientCode:'P-001',date:'2026-01-01',modality:'spine',view:'PA',side:'na',
    metrics:[{label:'Cobb T5–T12',value:28,source:'manual'}],notes:'Türkçe العربية',createdAt:'2026-01-01T12:00:00Z',...overrides};
}
describe('patient measurement archive',()=>{
  beforeEach(()=>localStorage.clear());
  it('round trips Turkish and Arabic text without altering values',()=>{
    const record=study();writeStudies([record]);expect(readStudies()).toEqual([record]);
    expect(parseArchive(serializeArchive([record]))).toEqual([record]);
  });
  it('normalizes patient codes consistently',()=>expect(validateStudy(study({patientCode:' p-001 '})).patientCode).toBe('P-001'));
  it.each(['2026-02-30','2026-13-01','2026-2-01','bad'])('rejects an invalid date %s',date=>expect(validStudyDate(date)).toBe(false));
  it('accepts a valid leap day',()=>expect(validStudyDate('2024-02-29')).toBe(true));
  it.each([NaN,Infinity,-1,181])('rejects invalid measurement %s',value=>{
    expect(()=>validateStudy(study({metrics:[{label:'Cobb',value,source:'manual'}]}))).toThrow();
  });
  it('rejects coercible arrays used in place of enum strings',()=>{
    expect(()=>validateStudy({...study(),modality:['spine']})).toThrow();
    expect(()=>validateStudy({...study(),metrics:[{label:'Cobb',value:25,source:['ai']}]})).toThrow();
  });
  it('rejects duplicate IDs and unsupported backup versions',()=>{
    expect(()=>parseArchive(JSON.stringify({version:1,studies:[study(),study()]}))).toThrow();
    expect(()=>parseArchive(JSON.stringify({version:2,studies:[]}))).toThrow();
  });
  it('merges identical backups idempotently and preserves existing records',()=>{
    expect(mergeStudies([study()],[study()])).toHaveLength(1);
    expect(mergeStudies([study()],[study({id:'study-2'})])).toHaveLength(2);
  });
  it('rejects ID collisions with different values rather than overwriting',()=>{
    expect(()=>mergeStudies([study()],[study({notes:'changed'})])).toThrow('backup-conflict');
  });
  it('preserves previous storage when serialization fails',()=>{
    writeStudies([study()]);const original=localStorage.getItem(ARCHIVE_KEY);
    expect(()=>writeStudies([study({date:'bad'})])).toThrow();
    expect(localStorage.getItem(ARCHIVE_KEY)).toBe(original);
  });
  it('surfaces storage failures instead of pretending a save succeeded',()=>{
    const storage={setItem:vi.fn(()=>{throw new Error('quota');})} as unknown as Storage;
    expect(()=>writeStudies([study()],storage)).toThrow('quota');
  });
  it('uses the same UTF-8 byte limit on export and restore',()=>{
    const large=Array.from({length:500},(_,i)=>study({id:`study-${i}`,notes:'ş'.repeat(2000)}));
    expect(()=>serializeArchive(large)).toThrow('archive-full');
    const smaller=large.slice(0,100);expect(parseArchive(serializeArchive(smaller))).toEqual(smaller);
  });
  it('compares the same patient, view and labeled metric',()=>{
    const later=study({id:'study-2',date:'2026-03-01',metrics:[{label:'Cobb T5–T12',value:24,source:'manual'}]});
    expect(measurementDelta(study(),later,'Cobb T5–T12')).toBe(-4);
  });
  it.each([{patientCode:'P-002'},{view:'AP'},{view:'unknown'},{date:'2025-01-01'},{modality:'foot',side:'left'}] as Partial<SavedStudy>[])('blocks unrelated comparison %o',change=>{
    expect(measurementDelta(study(),study({id:'study-2',...change}),'Cobb T5–T12')).toBeNull();
  });
  it('does not match different vertebral levels',()=>{
    expect(comparableStudies(study(),study({id:'study-2',metrics:[{label:'Cobb T6–T12',value:28,source:'manual'}]}),'Cobb T5–T12')).toBe(false);
  });
  it('never compares left and right feet or unknown sides',()=>{
    const foot=study({modality:'foot',view:'lateral',side:'left'});
    expect(comparableStudies(foot,{...foot,id:'study-2',side:'right'},'Cobb T5–T12')).toBe(false);
    expect(comparableStudies({...foot,side:'unknown'},{...foot,id:'study-2',side:'unknown'},'Cobb T5–T12')).toBe(false);
  });
  it('escapes CSV quotes, commas and spreadsheet formulas',()=>{
    const csv=studiesCsv([study({patientCode:'=HYPERLINK("x")',notes:'@SUM(1,2)\n"note"'})]);
    expect(csv).toContain('"\'=HYPERLINK(""x"")"');expect(csv).toContain('"\'@SUM(1,2)\n""note"""');
  });
  it('clear all local data also removes the new archive and consent',()=>{
    writeStudies([study()]);localStorage.setItem('cobbai_kvkk','1');localStorage.setItem('unrelated','keep');
    clearAllLocalData();expect(localStorage.getItem(ARCHIVE_KEY)).toBeNull();expect(localStorage.getItem('cobbai_kvkk')).toBeNull();
    expect(localStorage.getItem('unrelated')).toBe('keep');
  });
});
