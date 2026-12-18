import { act,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { afterEach,describe,expect,it,vi } from 'vitest';
import { ComparisonPanel } from '@/components/ComparisonPanel/ComparisonPanel';
import { getT } from '@/lib/i18n';

vi.mock('@/lib/imagePreprocessing',()=>({preprocessXray:vi.fn(async()=>({base64:'synthetic',mimeType:'image/png',width:100,height:200}))}));
const t=getT('tr');
const props={modality:'spine' as const,lang:'tr' as const,t,patientAge:'',patientGender:''};
async function upload(container:HTMLElement){
  fireEvent.change(container.querySelector('input[type="file"]')!,{target:{files:[new File(['synthetic'],'synthetic.png',{type:'image/png'})]}});
  await screen.findByRole('button',{name:t.prevAnalyzeBtn});
}
describe('comparison AI consent',()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it('shows a useful error for an unsupported first upload',async()=>{
    const {container}=render(<ComparisonPanel {...props} consentGiven={false}/>);
    fireEvent.change(container.querySelector('input[type="file"]')!,{target:{files:[new File(['bad'],'scan.dcm',{type:'application/dicom'})]}});
    expect(await screen.findByRole('alert')).toHaveTextContent('En fazla 20 MB JPEG veya PNG seçin.');
  });
  it('keeps comparison analysis disabled without data-processing consent',async()=>{
    const fetchMock=vi.fn();vi.stubGlobal('fetch',fetchMock);
    const {container}=render(<ComparisonPanel {...props} consentGiven={false}/>);
    await upload(container);
    const button=screen.getByRole('button',{name:t.prevAnalyzeBtn});expect(button).toBeDisabled();
    fireEvent.click(button);expect(fetchMock).not.toHaveBeenCalled();
  });
  it('aborts an outstanding request and ignores its response after consent is withdrawn',async()=>{
    let resolve!:(response:Response)=>void;
    const fetchMock=vi.fn(()=>new Promise<Response>(done=>{resolve=done;}));vi.stubGlobal('fetch',fetchMock);
    const {container,rerender}=render(<ComparisonPanel {...props} consentGiven/>);
    await upload(container);
    expect(screen.getByRole('button',{name:t.prevAnalyzeBtn})).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox',{name:/Önceki grafi/}));
    fireEvent.click(screen.getByRole('button',{name:t.prevAnalyzeBtn}));
    await waitFor(()=>expect(fetchMock).toHaveBeenCalledOnce());
    const signal=(fetchMock.mock.calls[0] as unknown as [string,RequestInit])[1].signal!;
    rerender(<ComparisonPanel {...props} consentGiven={false}/>);expect(signal.aborted).toBe(true);
    await act(async()=>{resolve({ok:true,json:async()=>({is_valid_xray:true,image_quality:'good',curves:[]})} as Response);});
    expect(screen.getByRole('button',{name:t.prevAnalyzeBtn})).toBeDisabled();
    expect(screen.queryByText('AI yanıtı geçersiz')).toBeNull();
  });
});
