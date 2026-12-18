/**
 * clinicalRules.ts
 *
 * Local, deterministic clinical recommendation engine.
 * REPLACES Gemini-generated clinical text — no API tokens spent.
 *
 * All recommendations use cautious wording per good clinical practice:
 * "consider", "refer to specialist", "clinical correlation required".
 *
 */

import type { Lang } from '@/lib/i18n';

export type SeverityLevel = 'normal' | 'mild' | 'moderate' | 'severe';
export type CurveLocation = 'thoracic' | 'thoracolumbar' | 'lumbar' | string;

export interface ClinicalRec {
  overallDescription:      string;
  ageBasedRecommendation:  string;
  treatmentPlan:           string;
  followupPlan:            string;
  imagingIndications:      string;
}

export interface FootClinicalRec {
  overallDescription:     string;
  treatmentPlan:          string;
  followupPlan:           string;
  imagingIndications:     string;
  orthoticRecommendation: string;
}

// Do not assign a treatment path to an unconfirmed model output.
export function getSpineRecs(_cobb:number, _location:CurveLocation, lang:Lang, _age?:string, _gender?:string, _risser?:string):ClinicalRec {
  const [overallDescription,ageBasedRecommendation,treatmentPlan,followupPlan,imagingIndications]={
    tr:['Klinik doğrulama gerekli.','Boy uzaması ve iskelet olgunluğunu değerlendirin.','Uç omurları doğrulayın ve klinik yol haritasını kullanın.','Önceki grafilerde aynı eğriyi karşılaştırın.','Ek görüntüleme ihtiyacına muayene bulgularıyla karar verin.'],
    en:['Clinical verification required.','Assess growth and skeletal maturity.','Confirm end vertebrae before discussing options.','Compare the same curve on prior films.','Base further imaging on clinical findings.'],
    ar:['يلزم التحقق السريري.','قيّم النمو ونضج الهيكل العظمي.','تحقق من الفقرات الطرفية قبل مناقشة الخيارات.','قارن نفس المنحنى بالصور السابقة.','حدّد الحاجة للتصوير بناءً على الفحص.']
  }[lang];
  return {overallDescription,ageBasedRecommendation,treatmentPlan,followupPlan,imagingIndications};
}

// ── Foot recommendations ──────────────────────────────────────

export function getFootRecs(
  mearyAngle: number,
  severity: string,
  flexibility: string,
  lang: Lang,
  ageStr?: string
): FootClinicalRec {
  const age = ageStr ? parseFloat(ageStr) : NaN;
  const isChild = !isNaN(age) && age < 8;
  const isFlexible = flexibility === 'flexible';

  if (lang === 'tr') return getFootRecsTR(mearyAngle, severity, isFlexible, isChild, age);
  if (lang === 'ar') return getFootRecsAR(mearyAngle, severity, isFlexible, isChild, age);
  return getFootRecsEN(mearyAngle, severity, isFlexible, isChild, age);
}

function getFootRecsEN(meary: number, sev: string, flexible: boolean, isChild: boolean, _age: number): FootClinicalRec {
  const sev_ = sev.charAt(0).toUpperCase() + sev.slice(1);
  return {
    overallDescription: `${sev_} pes planus with Meary angle ${meary}°. ${flexible ? 'Flexible flatfoot — arch corrects on tiptoe.' : 'Rigid flatfoot — arch does not correct on tiptoe.'} ${isChild ? 'Under age 8, physiological flatfoot is common and often resolves spontaneously.' : ''} Clinical correlation required.`,
    treatmentPlan:
      sev === 'normal'   ? 'No intervention required. Appropriate footwear recommended.' :
      sev === 'mild'     ? 'Short Foot Exercise (SFE), tibialis posterior strengthening. OTC insoles may be considered.' :
      sev === 'moderate' ? (flexible ? 'Custom UCBL orthosis + SFE physiotherapy. Appropriate footwear.' : 'Semi-rigid UCBL. Physiotherapy. Surgical consultation if conservative treatment fails.') :
                           'Surgical consultation recommended. Custom AFO/UCBL. Detailed imaging for surgical planning.',
    followupPlan:
      sev === 'normal'   ? 'Annual review if symptomatic.' :
      sev === 'mild'     ? 'Follow-up every 6 months.' :
      sev === 'moderate' ? 'Follow-up every 3–4 months. Assess orthotic compliance.' :
                           'Per surgical team recommendation.',
    imagingIndications: meary > 20 ? 'Consider MRI/CT for surgical planning if conservative treatment fails.' : 'Routine weight-bearing lateral foot X-ray at follow-up.',
    orthoticRecommendation:
      sev === 'normal'   ? 'Standard footwear with medial arch support.' :
      sev === 'mild'     ? 'OTC arch support insoles (e.g., Superfeet). Firm heel counter.' :
      sev === 'moderate' ? 'Custom semi-rigid UCBL orthosis. Replace every 12–18 months in children.' :
                           'Custom AFO or UCBL. Consider foot surgery referral.',
  };
}

function getFootRecsTR(meary: number, sev: string, flexible: boolean, isChild: boolean, _age: number): FootClinicalRec {
  const sevTR = { normal:'normal', mild:'hafif', moderate:'orta', severe:'şiddetli' }[sev] ?? sev;
  return {
    overallDescription: `Meary açısı ${meary}° — ${sev==='normal'?'normal kemer':sevTR+' pes planus'} tespit edildi. ${flexible?'Esnek tip: parmak ucunda kemer oluşuyor.':'Rijit tip: parmak ucunda kemer oluşmuyor.'} ${isChild?'8 yaş altı çocuklarda fizyolojik düz taban sık görülür ve çoğunlukla kendiliğinden düzelir.':''} Klinik korelasyon gereklidir.`,
    treatmentPlan:
      sev==='normal'   ? 'Müdahale gerekmez. Uygun ayakkabı önerilir.' :
      sev==='mild'     ? 'Kısa ayak egzersizi (SFE), tibialis posterior güçlendirme. Hazır tabanlık düşünülebilir.' :
      sev==='moderate' ? (flexible?'Özel UCBL ortezi + SFE fizyoterapisi. Uygun ayakkabı.':'Yarı sert UCBL. Fizyoterapi. Konservatif tedavi başarısız olursa cerrahi konsültasyon.') :
                         'Cerrahi konsültasyon önerilir. Özel AFO/UCBL. Cerrahi planlama için ileri görüntüleme.',
    followupPlan: sev==='normal'?'Şikayet varsa yıllık kontrol.':sev==='mild'?'6 ayda bir.':sev==='moderate'?'3–4 ayda bir.':'Cerrahi ekip takvimine göre.',
    imagingIndications: meary>20?'Konservatif tedavi başarısız olursa cerrahi planlama için MRI/BT düşünülmeli.':'Rutin ayakta lateral ayak grafisi.',
    orthoticRecommendation:
      sev==='normal'   ? 'İç kemer destekli standart ayakkabı.' :
      sev==='mild'     ? 'Hazır ark destekli tabanlık. Sert topuk bölmeli ayakkabı.' :
      sev==='moderate' ? 'Özel yarı sert UCBL ortezi. Çocuklarda 12–18 ayda değişim.' :
                         'Özel AFO veya UCBL. Ayak cerrahisi konsültasyonu.',
  };
}

function getFootRecsAR(meary: number, sev: string, flexible: boolean, isChild: boolean, _age: number): FootClinicalRec {
  const sevAR = { normal:'طبيعي', mild:'خفيف', moderate:'متوسط', severe:'شديد' }[sev] ?? sev;
  return {
    overallDescription: `زاوية ميري ${meary}° — ${sev==='normal'?'قوس طبيعي':sevAR+' قدم مسطحة'} تم تشخيصه. ${flexible?'مرن: القوس يتشكل على أطراف الأصابع.':'صلب: القوس لا يتشكل.'} ${isChild?'عند الأطفال دون 8 سنوات، القدم المسطحة الفسيولوجية شائعة وتحسن تلقائياً.':''} التقييم السريري ضروري.`,
    treatmentPlan: sev==='normal'?'لا تدخل. حذاء مناسب.':sev==='mild'?'تمارين القدم القصيرة (SFE). نعل طبي.':sev==='moderate'?(flexible?'جبيرة UCBL مخصصة + تمارين.':'UCBL + علاج طبيعي. استشارة جراحية إن لزم.'):' استشارة جراحية. AFO/UCBL.',
    followupPlan: sev==='normal'?'سنوياً إن وجدت أعراض.':sev==='mild'?'كل 6 أشهر.':sev==='moderate'?'كل 3-4 أشهر.':'وفق جدول الفريق الجراحي.',
    imagingIndications: meary>20?'MRI/CT للتخطيط الجراحي إن فشل العلاج التحفظي.':'صورة جانبية واقفة دورية.',
    orthoticRecommendation: sev==='normal'?'حذاء بدعم للقوس.':sev==='mild'?'نعل طبي جاهز.':sev==='moderate'?'UCBL مخصص.':'AFO أو UCBL مخصص.',
  };
}
