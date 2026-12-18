import {useEffect,useState} from 'react';
import './care.css';

const info=[
  ['Günlük hareket','Doktorunuz özel bir kısıtlama getirmediyse sevdiğiniz sporu sürdürün. Uzun oturma sürelerini kısa hareket molalarıyla bölün. Tek bir “doğru” duruşu gün boyu korumaya çalışmayın.'],
  ['Kontroller','Önceki grafileri, raporları ve tarihlerini götürün. Açıyı aynı eğride ve benzer çekim koşullarında karşılaştırmak önemlidir. Birkaç derecelik fark her zaman ilerleme anlamına gelmez.'],
  ['Korse ve cilt','Kullanım saatlerini tedavi ekibiniz belirler. Geçmeyen kızarıklık, yara veya ağrıda ekibinize ulaşın. Korsenizi kendiniz kesmeyin veya ayarını değiştirmeyin.'],
  ['Büyüme ve destek','Büyüme hızı takip planını değiştirebilir. Görünüş, kaygı ve okul yaşamıyla ilgili güçlükleri ekibinizle konuşun. Skolyoz sizin hatanız değildir.'],
];
const questions=['Ana eğrim hangi bölgede ve hangi yöne bakıyor?','Büyümem ne kadar devam edecek?','Eski grafiye göre gerçek bir değişim var mı?','Korse veya kişiye özel egzersiz gerekli mi?','Bir sonraki kontrol ne zaman ve hangi durumda daha erken gelmeliyim?'];
function Advice(){
  const [done,setDone]=useState<string[]>([]);
  return <>
    <h1>Skolyozla günlük yaşam</h1>
    <p className="lead">Takibinizde nelerin önemli olduğunu öğrenin, bir sonraki görüşmenize hazırlanın.</p>
    <div className="care-grid">
      <section>
        <h2>Günlük öneriler</h2>
        {info.map(([title,text],i)=><details key={title} open={i===0}><summary>{title}</summary><p>{text}</p></details>)}
        <a className="action" href="/?care=exercise">Nefes molasını aç →</a>
      </section>
      <section>
        <h2>Randevu listem</h2>
        <p>Görüştüğünüz soruları işaretleyin. İşaretler bu sayfada kalır.</p>
        {questions.map(q=><label key={q}><input type="checkbox" checked={done.includes(q)} onChange={e=>setDone(e.target.checked?[...done,q]:done.filter(s=>s!==q))}/>{q}</label>)}
        <progress value={done.length} max={questions.length}/><strong>{done.length} / {questions.length} konu görüşüldü</strong>
        <div className="buttons"><button onClick={()=>window.print()}>Listeyi yazdır</button><button onClick={()=>setDone([])}>Temizle</button></div>
      </section>
    </div>
    <section className="danger"><h3>Ne zaman yardım almalıyım?</h3>
      <p>Yeni başlayan güç kaybı, idrar veya dışkı kontrolünde değişim ya da ciddi nefes darlığında acile başvurun. Türkiye’de 112’yi arayın. Gece uyandıran ağrı veya hızlı değişim varsa kontrol gününü beklemeden hekime ulaşın.</p>
    </section>
    <a href="https://www.srs.org/Patients/Conditions/Scoliosis/Idiopathic-Scoliosis" rel="noreferrer" target="_blank">Scoliosis Research Society · Hasta bilgileri ↗</a>
  </>;
}

const controller=import.meta.env.VITE_CARE_CONTROLLER?.trim();
const contact=import.meta.env.VITE_CARE_CONTACT?.trim();
const configured=!!controller&&!!contact&&import.meta.env.VITE_CARE_APPROVED==='true';
const phases=['Rahat bir konum alın','Nefesinizi fark edin','Nefesi serbest bırakın','Dinlenin ve kontrol edin'];
const cues=['Ayaklarınızı destekleyin. Omuzlarınızı ve çenenizi gevşetin.','Doğal hızınızda soluyun. Nefesinizi tutmayın veya zorlamayın.','Nefes verirken rahat kalın. Gövdeyi bükmeyin, çevirmeyin.','Kendinizi nasıl hissediyorsunuz? Rahatsızlık varsa çalışmayı bitirin.'];
type Direction={curve:string;region:string;target:string};
function Back({plan,active}:{plan?:Direction;active:boolean}){
  const y=plan?.region==='Bel'?171:100;
  const side=plan?.curve==='Sağ'?1:-1;
  return <svg role="img" aria-label={plan?plan.region+' bölgesinde '+plan.curve+' dışbükey eğri ve '+plan.target+' nefes hedefi, arkadan görünüm':'Rahat nefes, arkadan görünüm'} viewBox="0 0 250 240">
    <path d="M107 12 L104 31 Q98 39 57 48 Q30 56 35 122 L38 208 H58 L65 94 Q87 155 66 197 L62 224 H188 L184 197 Q163 155 185 94 L192 208 H212 L215 122 Q220 56 193 48 Q152 39 146 31 L143 12" fill="#193849" stroke="#558194" strokeWidth="1.5"/>
    {[0,1,2,3,4].map(i=><path key={i} transform={'translate(0 '+i*13+')'} d="M77 85 Q83 61 125 68 Q167 61 173 85" stroke="#476776" fill="none" strokeWidth="3"/>)}
    <path d="M125 38 V210" stroke="#82a0aa" strokeDasharray="3 6" strokeWidth="2"/>
    <path d={plan?'M125 38 V'+(y-44)+' C'+(125+side*36)+' '+(y-16)+' '+(125+side*36)+' '+(y+16)+' 125 '+(y+44)+' V216':'M125 38 V216'} stroke={plan?'#ffc075':'#c9edea'} strokeDasharray="4 4" strokeLinecap="round" strokeWidth="5" fill="none"/>
    <circle cx={plan?plan.target==='Sağ'?155:95:125} cy={plan?y:105} r={plan?23:40} className={active?'pulse':''} stroke="#56f6ca" strokeWidth="2" fill="#54e8c53b"/>
    <g fill="#d8f5ef" fontSize="14" textAnchor="middle"><text x="38" y="34">Sol</text><text x="212" y="34">Sağ</text></g>
  </svg>
}
function Session({plan}:{plan?:Direction}){
  const [seconds,setSeconds]=useState(0);
  const [running,setRunning]=useState(false);
  const finished=seconds>=60;
  const step=Math.min(3,Math.floor(seconds/15));
  useEffect(()=>{
    if(!running||finished)return;
    const id=window.setInterval(()=>setSeconds(s=>Math.min(s+1,60)),1000);
    const pause=()=>{if(document.hidden)setRunning(false)};
    document.addEventListener('visibilitychange',pause);
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',pause)};
  },[running,finished]);
  return <section className="session">
    <div>
      <Back plan={plan} active={running&&!finished}/>
      <p>Arkadan görünüm · Şema{plan?' · Turuncu eğri, yeşil hedef':''}</p>
    </div>
    <div>
      <strong>{plan?'Fizyoterapist planı':'Genel nefes molası'} · {60-seconds} sn</strong>
      <progress max="60" value={seconds} aria-label="Geçen süre"/>
      <div aria-live="polite">
        <h2>{finished?'Mola tamamlandı':phases[step]}</h2>
        {finished?<p>Normal etkinliğinize rahatça dönün. Yeni yakınmaları ekibinize bildirin.</p>:<>
          {plan&&<p>{plan.region} · Dışbükey taraf {plan.curve.toLocaleLowerCase('tr')} · Hedef {plan.target.toLocaleLowerCase('tr')}</p>}
          <p>{plan&&step===0?'Fizyoterapistinizin öğrettiği destekli uzama pozisyonunu alın.':plan&&step===1?
            'Öğrendiğiniz solunum sırasında '+plan.target.toLocaleLowerCase('tr')+' '+(plan.region==='Bel'?'bel yanındaki':'arka kaburgalardaki')+' hareketi fark edin. Derinliği zorlamayın.':cues[step]}</p>
        </>}
      </div>
      <div className="buttons">
        <button className="action" onClick={()=>{if(finished)setSeconds(0);setRunning(!running||finished)}}>{finished?'Yeniden başlat':running?'Duraklat':seconds?'Devam et':'Başlat'}</button>
        <button onClick={()=>{setRunning(false);setSeconds(0)}}>Bitir ve sıfırla</button>
      </div>
      <p>Her bölüm 15 saniye sürer. Sayaç nefes hızını belirlemez.</p>
    </div>
  </section>
}

function Prescription(){
  const [plan,setPlan]=useState<Direction>({curve:'',region:'',target:''});
  const [approved,setApproved]=useState(false);
  const ready=plan.curve&&plan.region&&plan.target;
  const field=(key:keyof Direction,title:string,options:string[])=><label>{title}
    <select value={plan[key]} onChange={e=>{setApproved(false);setPlan({...plan,[key]:e.target.value,...(key==='target'?{}:{target:''})})}}>
      <option value="">Seçin</option>{options.map(s=><option key={s}>{s}</option>)}
    </select></label>;
  return <>
    <p>Tek eğri için arkadan bakışta kişinin kendi sağını ve solunu kullanın. Çift eğri, ameliyat sonrası veya yön belirsizliğinde bu çalışmayı kullanmayın.</p>
    <div className="care-grid">
      {field('region','Tek eğrinin bölgesi',['Sırt','Bel'])}
      {field('curve','Dışbükey taraf',['Sağ','Sol'])}
      {field('target','Terapistin gösterdiği nefes hedefi',['Sağ','Sol'])}
    </div>
    {ready&&<label><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>Yetişkinim veya yasal temsilci olarak eşlik ediyorum. Bu bölge, yön ve hedef fizyoterapist tarafından birebir öğretildi. Hekim kısıtlaması ve mevcut yakınma yok.</label>}
    {ready&&approved&&<Session plan={plan}/>}
  </>;
}

function Example(){
  const [index,setIndex]=useState(0);
  const examples=[{region:'Sırt',curve:'Sağ',target:'Sol'},{region:'Bel',curve:'Sol',target:'Sağ'}];
  return <details>
    <summary>Örnek şemaları incele</summary>
    <div className="buttons">{examples.map((p,i)=>
      <button key={p.region} aria-pressed={i===index} onClick={()=>setIndex(i)}>Örnek {i+1} · {p.region}</button>)}</div>
    <Back plan={examples[index]} active={false}/>
    <p aria-live="polite">{examples[index].curve} dışbükey eğri turuncu, örnek {examples[index].target.toLocaleLowerCase('tr')} nefes hedefi yeşil gösterilir. Bu örneklerden kendi hedefinizi seçmeyin.</p>
  </details>;
}

function Exercise(){
  const [mode,setMode]=useState<'general'|'plan'>('general');
  const [consent,setConsent]=useState(false);
  useEffect(()=>{
    const clear=()=>{setMode('general');setConsent(false)};
    window.addEventListener('pagehide',clear);
    return ()=>window.removeEventListener('pagehide',clear);
  },[]);
  return <>
    <h1>Nefes ve duruş</h1>
    <p className="lead">Genel bir mola verin veya yüz yüze öğrendiğiniz Schroth çalışmasının nefes hedefini hatırlayın.</p>
    <div className="buttons">
      <button aria-pressed={mode==='general'} onClick={()=>{setMode('general');setConsent(false)}}>Genel mola</button>
      <button aria-pressed={mode==='plan'} onClick={()=>setMode('plan')}>Schroth · Yönlü nefes</button>
    </div>
    <p className="warning">Ağrı, uyuşma, baş dönmesi veya nefes darlığında hemen bırakın. Şiddetli yakınmada 112’yi arayın. Bu araç hareketi denetlemez ve tedavi yerine geçmez.</p>
    {mode==='general'?<Session/>:<section>
      <h2>Önce planınızı doğrulayın</h2>
      <p>Schroth üç boyutlu bir yaklaşımdır. Eğrinin yönü tek başına hedefi belirlemez. Yeni bir düzeltme hareketi denemeyin. Yanlış yön veya zorlama ağrıya neden olabilir.</p>
      {!configured?<div>
        <p className="warning">Yalnızca eğitim örneği. Veri sorumlusu ve yayın onayı tanımlanmadığı için kişisel kullanım kapalı. Gerçek sağlık bilgisi girmeyin.</p>
        <Example/>
      </div>:<>
        <details open><summary>KVKK aydınlatma metni · Yönlü nefes</summary>
          <p>Veri sorumlusu {controller}. Başvuru kanalı {contact}.</p>
          <p>Eğri bölgesi, yön ve terapistin nefes hedefi bu formdan otomatik olarak alınır. Özel nitelikli sağlık bilgileriniz yalnızca seçilen çizimi ve yönergeyi göstermek amacıyla KVKK m. 6/3-a kapsamında açık rızanızla tarayıcı belleğinde işlenir. Bu modül seçimlerinizi kaydetmez ve üçüncü kişilere veya yurt dışına iletmez. Site erişim kayıtları ve çevrimiçi grafi analizi bu kapsamın dışındadır.</p>
          <p>Rıza vermeden genel molayı kullanabilirsiniz. Geri çektiğinizde çalışma durur ve seçimler temizlenir. KVKK m. 11 kapsamında bilgi isteme, amaç ve alıcıları öğrenme, düzeltme, silme, yok etme, işlemleri alıcılara bildirtme, otomatik sonuca itiraz ve zarar giderimi hakları için veri sorumlusuna başvurabilirsiniz.</p>
        </details>
        {!consent?<div>
          <h3>İsteğe bağlı açık rıza</h3>
          <p>Kendim veya yasal temsilcisi olduğum kişi için yalnızca yönlü nefes hatırlatıcısında belirtilen sağlık verilerinin bu oturumda işlenmesine açık rıza veriyorum.</p>
          <div className="buttons"><button className="action" onClick={()=>setConsent(true)}>Açık rıza ver ve ilerle</button><button onClick={()=>setMode('general')}>Rıza vermeden dön</button></div>
        </div>:<>
          <button onClick={()=>setConsent(false)}>Rızayı geri çek ve temizle</button>
          <Prescription/>
        </>}
      </>}
    </section>}
    <a href="https://www.hopkinsmedicine.org/health/conditions-and-diseases/scoliosis/schroth-method-for-scoliosis" target="_blank" rel="noreferrer">Johns Hopkins Medicine · Schroth yaklaşımı ↗</a>
  </>;
}

export default function PatientCare({page}:{page:'exercise'|'patient'}){
  useEffect(()=>{
    document.documentElement.lang='tr';
    document.title=page==='patient'?'Skolyoz önerileri · CobbAI':'Nefes ve duruş · CobbAI';
  },[page]);
  return <main className="care care-page">
    <nav><a href="/patients.html">← Hasta merkezi</a><a aria-current={page==='patient'?'page':undefined} href="/?care=patient">Öneriler</a><a aria-current={page==='exercise'?'page':undefined} href="/?care=exercise">Egzersiz</a></nav>
    <strong>CobbAI / Hasta rehberi</strong>
    {page==='patient'?<Advice/>:<Exercise/>}
  </main>
}
