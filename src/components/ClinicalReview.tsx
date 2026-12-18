import {useEffect,useState} from 'react';
import {roadmap,risserStage,type Review,type Safety,type Growth} from '@/lib/care';
import './care.css';

type Props={age:string;sex:string;image?:string;angle?:number|null;measurement?:string};

export function ClinicalReview({age,sex,image,angle,measurement}:Props){
  const [appearance,setAppearance]=useState('');
  const [percent,setPercent]=useState('');
  const [position,setPosition]=useState(90);
  const [data,setData]=useState<Omit<Review,'sex'|'age'|'risser'>>({
    cobb:'',verified:false,safety:'',idiopathic:false,menarche:'',growth:'',previous:'',months:'',comparable:false,
  });
  const update=(patch:Partial<typeof data>)=>setData(old=>({...old,...patch}));
  useEffect(()=>{
    setData(old=>({...old,verified:false,cobb:'',comparable:false}));
  },[measurement,angle]);
  const stage=risserStage(appearance,percent);
  const plan=roadmap({...data,age,sex,risser:stage});
  const fill=stage===5?100:stage?Number(percent):0;
  return <details className="care clinical" lang="tr" dir="ltr">
    <summary>Risser evresi ve klinik yol haritası <span>Hekim değerlendirmesi · TR</span></summary>
    <p>Yaş ve cinsiyeti yukarıdan girin. Bu formdaki ek bilgiler yalnızca bu oturumda kullanılır. Hasta, grafi veya ölçüm değiştiğinde doğrulamayı yenileyin.</p>
    <div className="care-grid">
      <section>
        <h3>1 · İliak apofiz</h3>
        <p>ABD Risser sistemi. İki iliak kresti grafide karşılaştırın. Bu araç gözleminizi evreye çevirir. <a href="https://www.acr.org/Data-Science-and-Informatics/AI-in-Your-Practice/AI-Use-Cases/Use-Cases/Scoliosis" target="_blank" rel="noreferrer">ACR ölçütleri ↗</a></p>
        {image&&<details><summary>Pelvis bölgesini incele</summary>
          <div className="pelvis"><img alt="Yüklenen grafiden inceleme alanı" src={image} style={{objectPosition:'50% '+position+'%'}}/></div>
          <label>Görüntüyü kaydır<input type="range" min="0" max="100" value={position} onChange={e=>setPosition(+e.target.value)}/></label>
        </details>}
        <label>Kemikleşme ve kaynaşma
          <select value={appearance} onChange={e=>{setAppearance(e.target.value);setPercent('');update({verified:false})}}>
            <option value="">Yetersiz görüntü / belirsiz</option>
            <option value="absent">Krestler tam görünüyor, apofiz kemikleşmemiş</option>
            <option value="open">Kemikleşme var, kaynaşma yok</option>
            <option value="partial">Kısmi kaynaşma veya asimetri</option>
            <option value="fused">İki tarafta tam kaynaşma</option>
          </select>
        </label>
        {appearance==='open'&&<label>Önden arkaya kemikleşen bölüm (%)<input type="number" min="1" max="100" value={percent} onChange={e=>{setPercent(e.target.value);update({verified:false})}}/></label>}
        <div className="crest">
          <svg viewBox="0 0 200 66" aria-label="İliak krest boyunca kemikleşme şeması" role="img">
            <path d="M8 40 Q96 -14 192 40 L176 65 H27Z" fill="#28404b"/>
            <path d="M8 34 Q96 -20 192 34" fill="none" stroke="#486371" strokeWidth="6"/>
            <path d="M8 34 Q96 -20 192 34" fill="none" stroke="#65e3bb" strokeWidth={stage===5?15:6} pathLength="100" strokeDasharray={fill+' 100'}/>
            <text x="22" y="54" fill="white" fontSize="13">Ön</text><text x="143" y="54" fill="white" fontSize="13">Arka</text>
          </svg>
          <strong aria-live="polite">{stage===null?'Evre belirsiz':'Risser '+stage}</strong>
        </div>
        <p>0 kemikleşme yok · 1 %25 altı · 2 %25–50 · 3 %50 üstü–75 · 4 %75 üstü · 5 tam kaynaşma. Sınırdaki bulguları uzmana doğrulatın. Evre tek başına büyümeyi belirlemez.</p>
      </section>
      <section>
        <h3>2 · Muayene ve ölçüm</h3>
        <p id="safety-hint">Yeni güç kaybı, tuvalet kontrolünde değişim veya ciddi nefes darlığı acildir. Gece ağrısı, atipik eğri, hızlı değişim veya diğer nörolojik bulgular öncelikli değerlendirme gerektirir.</p>
        <label>Uyarı bulguları<select aria-describedby="safety-hint" value={data.safety} onChange={e=>update({safety:e.target.value as Safety,verified:false})}>
          <option value="">Henüz değerlendirilmedi</option>
          <option value="urgent">Acil bulgu var</option>
          <option value="atypical">Öncelikli bulgu var</option>
          <option value="clear">Muayenede uyarı bulgusu yok</option>
        </select></label>
        <label>Ana Cobb açısı (°)<input type="number" min="0" max="180" step="0.1" value={data.cobb} onChange={e=>update({cobb:e.target.value,verified:false})}/></label>
        {angle!=null&&<button onClick={()=>update({cobb:String(angle),verified:false})}>Ekrandaki {angle}° değerini aktar</button>}
        <label>Klinik büyüme değerlendirmesi<select value={data.growth} onChange={e=>update({growth:e.target.value as Growth})}>
          <option value="">Belirsiz</option><option value="growing">Büyüme sürüyor</option><option value="mature">Büyüme tamamlandı</option>
        </select></label>
        {sex==='female'&&Number(age)>=10&&Number(age)<=18&&<label>İlk adet (isteğe bağlı)<select value={data.menarche} onChange={e=>update({menarche:e.target.value})}>
          <option value="">Bilinmiyor</option><option value="before">Henüz olmadı</option><option value="recent">Son iki yıl içinde</option><option value="past">İki yıldan önce</option>
        </select></label>}
        <details><summary>Önceki grafiyle karşılaştır</summary>
          <label>Önceki Cobb (°)<input type="number" step="0.1" min="0" max="180" value={data.previous} onChange={e=>update({previous:e.target.value,comparable:false})}/></label>
          <label>Geçen ay<input type="number" min="1" value={data.months} onChange={e=>update({months:e.target.value,comparable:false})}/></label>
          <label><input type="checkbox" checked={data.comparable} onChange={e=>update({comparable:e.target.checked})}/> Aynı eğri, karşılaştırılabilir seviyeler ve pozisyon</label>
        </details>
        <label><input type="checkbox" checked={data.idiopathic} onChange={e=>update({idiopathic:e.target.checked})}/> Adölesan idiyopatik skolyoz tanısı doğrulandı</label>
        <label><input type="checkbox" disabled={!data.cobb||data.safety!=='clear'} checked={data.verified} onChange={e=>update({verified:e.target.checked})}/> Hekim olarak ayakta grafiyi, uç omurları ve açıyı doğruladım</label>
      </section>
      <section className={data.safety==='urgent'?'danger':'decision'} aria-live="polite">
        <h3>3 · Görüşme planı</h3>
        <h2>{plan.title}</h2>
        {plan.steps.map((s,i)=><p key={i}>{s}</p>)}
        <p>Hekim kararına destek amaçlıdır. Reçete veya otomatik tanı oluşturmaz. Uzman ve kurum onayı öncesinde sadece eğitim örnekleri kullanın.</p>
        <a href="/?care=patient" target="_blank" rel="noreferrer">Hasta önerileri ↗</a> · <a href="/?care=exercise" target="_blank" rel="noreferrer">Egzersiz ↗</a>
        <p><a href="https://www.srs.org/Patients/Diagnosis-And-Treatment/Observation" target="_blank" rel="noreferrer">SRS izlem</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5795289/" target="_blank" rel="noreferrer">SOSORT</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3392381/" target="_blank" rel="noreferrer">Risser</a></p>
      </section>
    </div>
  </details>
}
