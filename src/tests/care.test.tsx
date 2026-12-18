import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render,fireEvent,screen,act} from '@testing-library/react';
import {risserStage,roadmap,type Review} from '@/lib/care';
import PatientCare from '@/components/PatientCare';
import {ClinicalReview} from '@/components/ClinicalReview';

afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllEnvs()});
const data:Review={age:'13',sex:'female',cobb:'23',growth:'growing',safety:'clear',verified:true,risser:1,previous:'',months:'',comparable:false,menarche:'before',idiopathic:true};
const plan=(change:Partial<Review>)=>roadmap({...data,...change});
describe('clinical gates',()=>{
  it.each([['open','',null],['open','0',null],['open','101',null],['open','24',1],['open','25',2],['open','26',2],['open','50',2],['open','51',3],['open','75',3],['open','76',4],['open','100',4],['partial','100',null],['fused','',5],['absent','',0],['','',null]] as const)('stages %s %s',(a,n,stage)=>expect(risserStage(a,n)).toBe(stage));
  it('prioritizes emergencies and does not extrapolate AIS thresholds',()=>{
    expect(plan({age:'',safety:'urgent',verified:false}).title).toContain('Acil');
    expect(plan({safety:'atypical',cobb:'65'}).title).toContain('Öncelikli');
    expect(plan({age:'9',cobb:'26'}).title).toContain('Erken');
    expect(plan({age:'19',cobb:'26'}).title).toContain('Erişkin');
    expect(plan({verified:false,cobb:'65'}).title).toContain('doğrulayın');
    expect(plan({idiopathic:false,cobb:'65'}).title).toContain('nedenini');
    expect(plan({sex:''}).title).toContain('cinsiyet');
    expect(plan({cobb:'9'}).title).toContain('karşılaştırın');
    expect(plan({growth:'mature',risser:0}).title).toContain('netleştirin');
    expect(plan({growth:'growing',risser:5}).title).toContain('netleştirin');
    expect(plan({cobb:'25',growth:'',risser:null}).title).toContain('netleştirin');
    expect(plan({cobb:'45'}).title).toContain('cerrahi');
    expect(plan({cobb:'25'}).title).toContain('Korse');
    expect(plan({cobb:'24.9'}).title).toContain('izlem');
  });
  it('requires comparable films and a valid interval for change',()=>{
    const prev={previous:'18',months:'6',comparable:true};
    expect(plan(prev).title).toContain('Korse');
    expect(plan({...prev,comparable:false}).title).toContain('izlem');
    expect(plan({...prev,months:'0'}).title).toContain('izlem');
    expect(plan({...prev,previous:'18.1'}).title).toContain('izlem');
    expect(plan({sex:'male'}).steps.join(' ')).not.toContain('Menarş');
  });
  it('requires renewed confirmation on a different angle',()=>{
    render(<ClinicalReview age="15" sex="female" angle={55}/>);
    fireEvent.change(screen.getByLabelText(/Uyarı bulguları/),{target:{value:'clear'}});
    fireEvent.click(screen.getByText(/değerini aktar/));
    fireEvent.click(screen.getByLabelText(/Adölesan/));
    const confirm=screen.getByLabelText(/Hekim olarak/);
    expect(confirm).not.toBeChecked();
    fireEvent.click(confirm);
    expect(screen.getByText(/cerrahisi görüşü/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Ana Cobb/),{target:{value:'40'}});
    expect(confirm).not.toBeChecked();
    expect(screen.queryByText(/cerrahisi görüşü/)).toBeNull();
  });
});
describe('exercise session',()=>{
  it('runs once, pauses and resets without clinical data',()=>{
    vi.useFakeTimers();
    render(<PatientCare page="exercise"/>);
    fireEvent.click(screen.getByText('Başlat'));
    act(()=>vi.advanceTimersByTime(16000));
    expect(screen.getByText('Nefesinizi fark edin')).toBeTruthy();
    fireEvent.click(screen.getByText('Duraklat'));
    act(()=>vi.advanceTimersByTime(60000));
    expect(screen.getByText('Nefesinizi fark edin')).toBeTruthy();
    fireEvent.click(screen.getByText('Devam et'));
    act(()=>vi.advanceTimersByTime(44000));
    expect(screen.getByText('Mola tamamlandı')).toBeTruthy();
    fireEvent.click(screen.getByText('Bitir ve sıfırla'));
    expect(screen.getByText('Başlat')).toBeTruthy();
  });
  it('requires separate consent, trained target and a new confirmation after changing it',async()=>{
    vi.resetModules();
    vi.stubEnv('VITE_CARE_CONTROLLER','Example');
    vi.stubEnv('VITE_CARE_CONTACT','Example contact');
    vi.stubEnv('VITE_CARE_APPROVED','true');
    const Page=(await import('@/components/PatientCare')).default;
    render(<Page page="exercise"/>);
    fireEvent.click(screen.getByText(/Yönlü nefes/));
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(screen.getByText('Açık rıza ver ve ilerle'));
    const selects=screen.getAllByRole('combobox');
    ['Bel','Sol','Sağ'].forEach((value,i)=>fireEvent.change(selects[i],{target:{value}}));
    expect(screen.queryByText('Başlat')).toBeNull();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByText('Başlat'));
    fireEvent.change(selects[1],{target:{value:'Sağ'}});
    expect(screen.queryByText('Duraklat')).toBeNull();
    expect(selects[2]).toHaveValue('');
    fireEvent.click(screen.getByText('Rızayı geri çek ve temizle'));
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});
