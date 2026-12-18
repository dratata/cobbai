import { useEffect, useRef, useState } from 'react';
import { lineTilt } from '@/lib/plateEvidence';
import type { Point } from '@/lib/spineMath';
import type { Lang } from '@/lib/i18n';
import { adjacentPairs,endPoints,pairAngle,type Detection,type LocalResponse } from '@/lib/localCobb';
import { pixelSensitivity } from '@/lib/manualMeasurement';
import type { LoadedImage } from '@/types';

export const localCopy={
  tr:{
    nearby:'Komşu omurları karşılaştır',difference:'Tek bir uç omur değiştiğinde oluşan farkı inceleyin. Doğru seviyeyi grafiden doğrulayın.',
    pixel:'Tek noktanın 1 piksel kayması açıyı yaklaşık şu kadar değiştirebilir',
    rescue:'İlk geometri kontrolü başarısız oldu. Geniş kadraj ve görüntü kenarlarından ikinci bir ön ölçüm oluşturuldu.',
    threshold:'Komşu seçimlerde 25° sınırı geçiliyor.',
    sparse:'Az sayıda omur eşleşti ve kadrajlar arasında belirgin fark var. Eğriliğin bir kısmı atlanmış olabilir. Grafi boyunca omurları kontrol edin ve elle ölçün.',
    upper:'Üst omur',lower:'Alt omur',order:'Numaralar yukarıdan aşağıya sıralamayı gösterir. Anatomik seviye adları değildir.',reset:'Otomatik seçime dön',custom:'Seçtiğiniz omurlar · 0–90°',
    title:'Otomatik Cobb ölçümü',device:'Cihazda hesaplanır · API anahtarı gerekmez',
    edge:'Kenar kontrolünden önce',lines:'Çizgileri gizle',show:'Çizgileri göster',
    outlier:'Bir aykırı kadraj dışlandı. Fark, kalan kadrajlar içindir. İki uç omuru kontrol edin.',
    gap:'Geniş kadrajda ek omur bulundu. Ölçüm uçlarını kontrol edin.',
    extended:'Uç omurlar ek kadrajlarla seçildi. İki son plağı elle doğrulayın.',
    verifying:'İki ek kadrajda uç omurlar kontrol ediliyor…',initialAngle:'İlk tahmin',change:'Düzeltme',
    boundary:'İlk ölçümlerin bazıları 25° veya altında, bazıları 25° üstünde. Uç omurları ve çizgileri elle doğrulayın.',
    warningSource:'Otomatik ölçüm uyarısı',
    steep:'Yüksek açı. Ölçüm gerçek açıdan düşük veya yüksek çıkabilir. Kadrajlar uyumlu olsa bile iki son plağı elle doğrulayın.',
    tilt:'Yataya göre eğim · Saat yönü pozitif',inspect:'Son plakları karşılaştır',
    hint:'Tek bir ön veya arka tam omurga grafisi (AP/PA) yükleyin. Omurlar otomatik işaretlenir. Grafi cihazınızda kalır.',
    loading:'Omurlar aranıyor…', comparing:'İşaretler karşılaştırılıyor…', initial:'İlk çalıştırmada model ve hesaplama dosyaları yüklenir (yaklaşık 19 MB).',
    extra:'Geniş kadrajdaki omur eğimleri karşılaştırılıyor…',
    axis:'Omur eksenleri ile son plakların yönleri uyuşmuyor. Açı belirgin ölçüde hatalı olabilir. Uçları elle kontrol edin.',
    geometry:'Omur şekli veya uç omurların konumu güvenilir biçimde doğrulanamadı. Hatalı sonuç riskinden dolayı açı gösterilmedi. Son plakları elle işaretleyin.',
    unstable:'Farklı kadrajlarda son plak çizgileri tutarlı bulunmadı. Açı gösterilmedi. Grafiyi kontrol edip elle ölçün.',
    weak:'Omur işaretleri yeterince tutarlı bulunamadı. Tam omurgayı içeren, dik ve ortalanmış bir grafi yükleyin veya elle ölçün.',
    quality:'Otomatik ölçüm için daha net, dik ve yüksek çözünürlüklü bir AP/PA grafisi yükleyin veya elle ölçün.',
    error:'Yerel model başlatılamadı. Bağlantıyı ve tarayıcı desteğini kontrol edin veya elle ölçün.',
    retry:'Yerel ölçümü yeniden dene',edit:'Noktaları kontrol et ve düzenle',manual:'Elle ölç',detected:'Eşleşen omur adayı',spread:'Ölçümler arası fark',
    review:'Deneysel ölçümdür. Görüntü yönü otomatik doğrulanmaz. AP/PA yönünü, uç omurları ve çizgileri raporlamadan önce hekim kontrol etmelidir.',
    detail:'Mavi çizgi üst, pembe çizgi alt son plağı gösterir. Fark, aynı uçların farklı kadrajlardaki açı aralığıdır. Klinik hata payını göstermez.',
    cloud:'İsteğe bağlı çevrimiçi analiz · Gemini',cloudHint:'Yalnızca çevrimiçi analiz için onam ve sunucuda API anahtarı gerekir.',
    full:'Altı ölçüm yuvası da dolu. Düzenleyicide bir ölçümü kaldırın.',source:'Yerel model',draft:'Ön ölçüm · 0–90°',
    report:'Cobb ölçüm raporu',note:'Yerel modelin önerdiği işaretleri içerir. Deneysel ölçümdür. Hekim doğrulaması gerekir.',
  },
  en:{
    nearby:'Compare adjacent levels',difference:'See how changing one end vertebra affects the angle. Verify levels on the image.',
    pixel:'Approximate maximum change if one point moves by 1 pixel',
    rescue:'Initial geometry check failed. Wide views and image edges support a second provisional reading.',
    threshold:'Adjacent choices cross 25°.',
    sparse:'Few vertebrae matched and readings vary across views. Part of the curve may be missing. Check the entire spine and measure manually.',
    upper:'Upper vertebra',lower:'Lower vertebra',order:'Numbers show order from top to bottom, not anatomical levels.',reset:'Restore automatic pair',custom:'Selected vertebrae · 0–90°',
    title:'Automatic Cobb measurement',device:'On device · No API key required',
    edge:'Before image edge refinement',lines:'Hide lines',show:'Show lines',
    outlier:'One outlier was excluded. The range covers the remaining views. Check both end vertebrae.',
    gap:'A wider crop revealed an additional vertebra. Check both endpoints.',
    extended:'Additional views helped locate the end vertebrae. Check both endplates manually.',
    verifying:'Checking both endpoints in two more views…',initialAngle:'Initial estimate',change:'Adjustment',
    boundary:'Some initial readings were at or below 25°, others above. Check both end vertebrae and lines manually.',
    warningSource:'Automatic measurement warning',
    steep:'Steep angle. Check both enlarged endplates. Similar readings across views can still have large errors.',
    tilt:'Tilt from horizontal · Clockwise positive',inspect:'Compare endplates',
    hint:'Upload one full frontal AP/PA spine radiograph. Vertebrae are marked automatically on this device.',
    loading:'Finding vertebrae…',comparing:'Comparing landmarks…',initial:'The first run loads the model and runtime (about 19 MB).',
    extra:'Checking wider views…',
    axis:'Vertebral axes and endplates disagree. The angle may be substantially off. Check both endpoints manually.',
    geometry:'The shape or position of the vertebrae could not be verified. Angle withheld. Mark the endplates manually.',
    unstable:'Endplate estimates disagree across views. Angle withheld. Review the image and measure manually.',
    weak:'Inconsistent landmarks. Upload an upright, centred full spine image or measure manually.',
    quality:'Use a clearer, upright, higher resolution AP/PA image or measure manually.',
    error:'Local model unavailable. Check connectivity and browser support or measure manually.',
    retry:'Retry on device',edit:'Check and edit landmarks',manual:'Measure manually',detected:'Matched vertebra candidates',spread:'Range across views',
    review:'Research estimate. View direction is unverified. A clinician must verify the AP/PA view, end vertebrae and lines before reporting.',
    detail:'Cyan and pink mark the upper and lower endplates. The range compares the same endpoints across crops. It cannot estimate clinical error.',
    cloud:'Optional online analysis · Gemini',cloudHint:'Only online analysis requires consent and a server API key.',
    full:'All six measurement slots are in use. Remove one in the editor.',source:'Local model',draft:'Preliminary · 0–90°',
    report:'Cobb measurement report',note:'Includes local model suggestions. Experimental measurements require clinical review.',
  },
  ar:{
    nearby:'مقارنة الفقرات المجاورة',difference:'راجع تغير الزاوية عند اختيار فقرة طرفية مجاورة وتحقق من المستوى على الصورة.',
    pixel:'أقصى تغير تقريبي عند تحريك نقطة واحدة بمقدار بكسل واحد',
    rescue:'لم ينجح فحص الشكل الأولي. استُخدمت صور أوسع وحواف الصورة لقراءة أولية ثانية.',
    threshold:'الخيارات المجاورة تتخطى حد 25 درجة.',
    sparse:'تطابق عدد قليل من الفقرات واختلفت القراءات بين الصور. قد يغيب جزء من الانحناء. راجع العمود الفقري بالكامل وقِس يدوياً.',
    upper:'الفقرة العلوية',lower:'الفقرة السفلية',order:'تشير الأرقام إلى الترتيب من أعلى إلى أسفل ولا تحدد المستوى التشريحي.',reset:'استعادة الاختيار التلقائي',custom:'الفقرات المختارة · 0–90°',
    title:'قياس كوب التلقائي',device:'على الجهاز دون مفتاح API',
    edge:'قبل ضبط الحواف',lines:'إخفاء الخطوط',show:'إظهار الخطوط',
    outlier:'استُبعدت نتيجة شاذة واحدة. النطاق يخص بقية النتائج. راجع الفقرتين الطرفيتين.',
    gap:'ظهرت فقرة إضافية في الإطار الأوسع. راجع طرفي القياس.',
    extended:'حُدّدت الفقرتان الطرفيتان باستخدام صور إضافية. راجع الصفيحتين يدوياً.',
    verifying:'جارٍ التحقق من الفقرتين الطرفيتين في صورتين إضافيتين…',initialAngle:'التقدير الأولي',change:'التعديل',
    boundary:'بعض القياسات الأولية عند 25° أو أقل وبعضها أعلى. تحقّق يدوياً من الفقرتين الطرفيتين والخطين.',
    warningSource:'تنبيه القياس التلقائي',
    steep:'زاوية كبيرة. راجع الصفيحتين في العرض المكبّر. قد يكون الخطأ كبيراً حتى عند توافق الإطارات.',
    tilt:'الميل عن الأفقي · مع عقارب الساعة موجب',inspect:'مقارنة الصفائح النهائية',
    hint:'حمّل صورة أمامية واحدة كاملة للعمود الفقري AP/PA. يتم تحديد الفقرات تلقائياً على جهازك.',
    loading:'جارٍ تحديد الفقرات…',comparing:'جارٍ مقارنة النقاط…',initial:'يُحمّل النموذج والمشغل أول مرة (حوالي 19 ميغابايت).',
    extra:'جارٍ التحقق بإطار أوسع…',
    axis:'تختلف اتجاهات محاور الفقرات والصفائح النهائية. قد يكون الخطأ كبيراً. راجع الطرفين يدوياً.',
    geometry:'تعذر تأكيد شكل الفقرات أو موضعها. لم تُعرض الزاوية. حدد الصفائح النهائية يدوياً.',
    unstable:'لم تتوافق خطوط الصفائح النهائية بين الإطارات. لم تُعرض الزاوية. راجع الصورة وقِس يدوياً.',
    weak:'النقاط غير متسقة. حمّل صورة كاملة ومستقيمة ومتمركزة أو قِس يدوياً.',
    quality:'حمّل صورة أمامية AP/PA أوضح وأعلى دقة أو قِس يدوياً.',
    error:'تعذّر تشغيل النموذج المحلي. تحقق من الاتصال والمتصفح أو قِس يدوياً.',
    retry:'إعادة القياس محلياً',edit:'مراجعة النقاط وتعديلها',manual:'قياس يدوي',detected:'الفقرات المرشحة المتطابقة',spread:'نطاق القياسات',
    review:'قياس بحثي أولي. لا يتم التحقق من اتجاه الصورة تلقائياً. يجب أن يتحقق الطبيب من اتجاه الصورة والفقرات والخطوط قبل التقرير.',
    detail:'الأزرق للخط العلوي والوردي للسفلي. النطاق يوضح اختلاف القياسات عبر الإطارات ولا يمثل هامش الخطأ السريري.',
    cloud:'تحليل اختياري عبر الإنترنت · Gemini',cloudHint:'يلزم إذن ومفتاح API على الخادم للتحليل عبر الإنترنت فقط.',
    full:'المواضع الستة مشغولة. احذف قياساً من المحرر.',source:'النموذج المحلي',draft:'قياس أولي · 0–90°',
    report:'تقرير قياس كوب',note:'يشمل اقتراحات نموذج محلي تجريبي. يجب على الطبيب مراجعتها.',
  },
};

export function localReview(d:Detection){
  if(d.reviewAxis)return 'axis';
  if(d.bodies.length<14&&(d.originalSpread??d.spread??0)>8)return 'sparse';
  // The review prompt starts earlier than the pixel search. Underestimation
  // can keep a steep curve below the image refinement threshold.
  if(Math.max(d.angle,d.originalAngle??0,d.beforeEdge??0,d.beforeCalibration??0)>=40)return 'steep';
  if(d.crosses25)return 'boundary';
  return d.recovered;
}

function PlateCrop({image,a,b,color,label,lines}:{
  image:LoadedImage;a:Point;b:Point;color:string;label:string;lines:boolean;
}){
  const length=Math.hypot(a.x-b.x,a.y-b.y);
  const width=length*2.2,height=width*.72;
  const originX=(a.x+b.x-width)/2,originY=(a.y+b.y-height)/2;
  const tilt=lineTilt(a,b);
  return <figure>
    <svg viewBox={[originX,originY,width,height].join(' ')} role="img" aria-label={label}>
      <image href={`data:${image.mimeType};base64,${image.base64}`} width={image.naturalWidth} height={image.naturalHeight}/>
      {lines&&<g stroke={color} strokeWidth={width*.009} fill="#041219">
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#041219" strokeWidth={width*.018}/>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
        {[a,b].map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={width*.017}/>)}
      </g>}
    </svg>
    <figcaption dir="ltr">{tilt>0?'+':''}{tilt.toFixed(1)}°</figcaption>
  </figure>;
}

type PanelProps={image:LoadedImage;result:LocalResponse;lang:Lang;onEdit:()=>void;onManual:()=>void;onRetry:()=>void;full:boolean;
  select:(upper:number,lower:number)=>void;reset:()=>void};
export function LocalPanel({image,result,lang,onEdit,onManual,onRetry,full,select,reset}:PanelProps){
  const t=localCopy[lang];
  const d=result.status==='ready'?result.detection:null;
  const [lines,setLines]=useState(true);
  const warning=d&&localReview(d);
  const alternatives=d?adjacentPairs(d):[];
  const sensitivity=d&&pixelSensitivity(endPoints(d.bodies,d.upper,d.lower));
  return <section className="local-cobb" aria-label={t.title} aria-live="polite" data-state={result.status}>
    <h2>{t.title}</h2>
    <p className="local-device">{t.device}</p>
    {d ? <>
      {warning&&<p className="local-review" role="alert">{t[warning]}</p>}
      {d.axisRescue&&d.spread!==null&&<p className="local-review">{t.rescue}</p>}
      {d.recovered&&warning!==d.recovered&&<p className="local-review">{t[d.recovered]}</p>}
      <div className="local-reading" data-review={!!warning}>
        <span>{d.spread===null?t.custom:t.draft}</span>
        <output aria-label="Cobb" dir="ltr">{d.angle.toFixed(1)}°</output>
        {d.beforeEdge!==undefined&&<span>{t.edge} <bdi dir="ltr">{d.beforeEdge.toFixed(1)}°</bdi></span>}
        {d.beforeCalibration!==undefined&&<span>{t.initialAngle} <bdi dir="ltr">{d.beforeCalibration.toFixed(1)}°</bdi>
          {' · '}{t.change} <bdi dir="ltr">{d.angle>d.beforeCalibration?'+':''}{(d.angle-d.beforeCalibration).toFixed(1)}°</bdi></span>}
      </div>
      <dl>
        <div><dt>{t.detected}</dt><dd>{d.bodies.length}</dd></div>
        {d.spread!==null&&<div><dt>{t.spread}</dt><dd dir="ltr">{d.spread.toFixed(1)}°</dd></div>}
      </dl>
      <div className="plate-heading">
        <strong>{t.inspect}</strong>
        <button onClick={()=>setLines(v=>!v)}>{lines?t.lines:t.show}</button>
      </div>
      <div className="local-ends">
        {(['upper','lower'] as const).map(key=>{
          const index=key==='upper'?0:2;
          const corners=d.bodies[d[key]].corners;
          return <div key={key}><label>{t[key]}
          <select aria-label={t[key]} value={d[key]} onChange={e=>{
            const n=Number(e.target.value);
            if(key==='upper')select(n,d.lower);else select(d.upper,n);
          }}>
            {d.bodies.map(({corners:c},i)=><option key={i} value={i}
              disabled={pairAngle(d.bodies,key==='upper'?i:d.upper,key==='lower'?i:d.lower)===null}>
              #{i+1} · {lineTilt(c[index],c[index+1]).toFixed(1)}°
            </option>)}
          </select>
          </label>
          <PlateCrop image={image} a={corners[index]} b={corners[index+1]} label={t[key]} lines={lines}
            color={key==='upper'?'#00e5ff':'#ff60d9'}/>
          </div>;
        })}
      </div>
      <p>{t.tilt}<br/>{t.order}</p>
      {alternatives.some(row=>(row.angle<=25)!==(d.angle<=25))&&<p className="local-review">{t.threshold}</p>}
      {alternatives.length>0&&<details className="level-check">
        <summary>{t.nearby}</summary>
        <p>{t.difference}</p>
        {alternatives.map(row=><button key={row.upper+'-'+row.lower}
          onClick={()=>select(row.upper,row.lower)}>
          <span>{t[row.end]} #{row[row.end]+1}</span>
          <bdi dir="ltr">{row.angle.toFixed(1)}°</bdi>
          <bdi dir="ltr">{row.change>0?'+':''}{row.change.toFixed(1)}°</bdi>
        </button>)}
        {sensitivity!==null&&<p>{t.pixel} <bdi dir="ltr">{sensitivity.toFixed(1)}°</bdi></p>}
      </details>}
      <button className="workflow-secondary local-primary" disabled={full} onClick={onEdit}>{t.edit}</button>
      {full&&<p>{t.full}</p>}
      {d.spread===null ? <button className="workflow-secondary" onClick={reset}>{t.reset}</button> : <p>{t.detail}</p>}
      <p className="local-review">{t.review}</p>
    </> : result.status==='running' ? <>
      <strong>{result.total===8?t.verifying:result.total===6?t.extra:result.progress ? t.comparing : t.loading}</strong>
      <progress aria-label={t.title} max={result.total??4} value={result.progress||undefined}/>
      <p>{t.initial}</p>
    </> : result.status!=='ready' && <>
      <p className="local-review">{t[result.status]}</p>
      {result.status==='error'&&<button className="workflow-secondary" onClick={onRetry}>{t.retry}</button>}
      <button className="workflow-secondary" onClick={onManual}>{t.manual}</button>
    </>}
  </section>;
}

export function LocalOverlay({detection:d,image,opacity,labels,lang}:{
  detection:Detection;image:LoadedImage;opacity:number;labels:boolean;lang:Lang
}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx)return;
    const {naturalWidth:w,naturalHeight:h}=image;
    const unit=Math.max(1,Math.min(w/295,h/500));
    ctx.clearRect(0,0,w,h);
    ctx.globalAlpha=opacity/100;
    ctx.lineJoin='round';
    d.bodies.forEach(({corners:ps},i)=>{
      const selected=i===d.upper||i===d.lower;
      if(!selected&&!labels)return;
      const color=i===d.upper?'#00e5ff':i===d.lower?'#ff60d9':'#91f7d9';
      ctx.beginPath();
      for(const k of [0,1,3,2])ctx.lineTo(ps[k].x,ps[k].y);
      ctx.closePath();
      ctx.strokeStyle=color;ctx.lineWidth=unit;ctx.stroke();
      ctx.fillStyle=color+(selected?'40':'16');ctx.fill();
      if(labels){
        const x=Math.max(0,Math.min(w-22*unit,Math.max(ps[1].x,ps[3].x)+10*unit));
        const y=(ps[0].y+ps[3].y)/2;
        ctx.font='bold '+(10*unit)+'px system-ui';
        ctx.fillStyle='#071118cf';ctx.fillRect(x,y-7*unit,18*unit,14*unit);
        ctx.fillStyle=color;ctx.fillText(String(i+1),x+3*unit,y+4*unit);
      }
    });
    const pts=endPoints(d.bodies,d.upper,d.lower);
    for(const i of [0,2]){
      const a=pts[i],b=pts[i+1],color=i?'#ff60d9':'#00e5ff';
      const dx=(b.x-a.x)*.8,dy=(b.y-a.y)*.8;
      ctx.beginPath();ctx.moveTo(a.x-dx,a.y-dy);ctx.lineTo(b.x+dx,b.y+dy);
      ctx.strokeStyle='#041219';ctx.lineWidth=unit*3.8;ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=unit*2;ctx.stroke();
      for(const p of [a,b]){
        ctx.beginPath();ctx.arc(p.x,p.y,unit*3,0,2*Math.PI);
        ctx.fillStyle='#06171c';ctx.fill();ctx.stroke();
      }
    }
    ctx.font='bold '+(15*unit)+'px system-ui';
    ctx.fillStyle='#06171ce6';
    const caution=localReview(d);
    const caption=(caution?'⚠ AI ':'AI ')+d.angle+'°';
    ctx.fillRect(6*unit,h*.48,ctx.measureText(caption).width+10*unit,25*unit);
    ctx.fillStyle=caution?'#ffcf72':'#8ff5cd';
    ctx.fillText(caption,11*unit,h*.48+18*unit);
  },[d,image,opacity,labels]);
  return <canvas id="overlay-canvas" ref={ref} width={image.naturalWidth} height={image.naturalHeight}
    aria-label={localCopy[lang].title} style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}/>;
}
