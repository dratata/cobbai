// Educational discussion prompts. No risk percentages, diagnoses or orders.
export type Safety = ''|'clear'|'urgent'|'atypical';
export type Growth = ''|'growing'|'mature';
export type Review = {
  age:string; sex:string; cobb:string; verified:boolean; idiopathic:boolean;
  growth:Growth; risser:number|null; safety:Safety; menarche:string;
  previous:string; months:string; comparable:boolean;
};

export function risserStage(appearance:string,percent:string):number|null {
  if(appearance==='fused')return 5;
  if(appearance==='absent')return 0;
  const n=Number(percent);
  if(appearance!=='open'||!Number.isFinite(n)||n<=0||n>100)return null;
  if(n<25)return 1;
  if(n<=50)return 2;
  return n<=75?3:4;
}

export function roadmap(r:Review){
  const plan=(title:string,...steps:string[])=>({title,steps});
  if(r.safety==='urgent')return plan('Acil değerlendirme','Yeni kuvvet kaybı, idrar veya dışkı kontrol değişikliği ya da ciddi solunum sıkıntısında beklemeyin. Acil servise başvurun, Türkiye’de 112’yi arayın. Egzersize başlamayın.');
  if(r.safety==='atypical')return plan('Öncelikli uzman değerlendirmesi','Gece ağrısı, nörolojik bulgu, hızlı değişim veya atipik eğri varsa ikincil nedenleri değerlendirin. Rutin idiyopatik skolyoz akışını kullanmayın.');
  if(r.safety!=='clear')return plan('Önce uyarı bulgularını değerlendirin');
  const age=Number(r.age),angle=Number(r.cobb);
  if(!r.age.trim()||!Number.isInteger(age)||age<0||age>120||!['female','male'].includes(r.sex))
    return plan('Hasta çubuğuna yaş ve cinsiyet girin');
  if(!r.verified||!r.cobb.trim()||!Number.isFinite(angle)||angle<0||angle>180)
    return plan('Ayakta çekilen grafide ana eğriyi doğrulayın','Üst ve alt uç omurları ve son plak çizgilerini kontrol edin. Otomatik öneriyi doğrudan kullanmayın.');
  if(age<10)return plan('Erken başlangıçlı eğrilik açısından değerlendirin','Çocuk omurga ekibine yönlendirin. Nedeni, büyümeyi ve solunum gelişimini ayrıca değerlendirin.');
  if(age>18)return plan('Erişkin değerlendirmesi','Ağrı, işlev kaybı, nörolojik muayene, denge ve eski grafilerde değişimi değerlendirin. Belirgin eğrilik, ilerleme veya işlev kaybında omurga uzmanı görüşü alın. Ergen korse eşikleri uygulanmaz.');
  if(angle<10)return plan('Ölçümü klinik bulgularla karşılaştırın','10° altı tek ölçüm skolyozu doğrulamaz. Asimetri veya değişim varsa ölçümü ve takip ihtiyacını gözden geçirin.');
  if(!r.idiopathic)return plan('Önce eğriliğin nedenini değerlendirin','Bu akış yalnızca hekim tarafından doğrulanmış adölesan idiyopatik skolyoz içindir. Diğer nedenler için çocuk omurga uzmanına başvurun.');
  const delta=angle-Number(r.previous);
  const comparison=r.comparable&&!!r.previous.trim()&&Number(r.previous)>=0&&Number(r.previous)<=180&&
    Number.isInteger(Number(r.months))&&Number(r.months)>0&&Number(r.months)<=age*12;
  const progressing=comparison&&delta>=5;
  const history=comparison?
    r.months+' ayda '+(delta>0?'+':'')+delta.toFixed(1).replace('.',',')+'° değişim. '+
      (progressing?'Olası ilerlemeyi ikinci okumayla doğrulayın ve kontrolü öne alın.':'Ölçüm değişkenliğini ve çekim pozisyonunu hesaba katın.'):
    'Karşılaştırılabilir önceki ölçüm olmadan ilerleme çıkarımı yapmayın.';
  const puberty=r.sex==='female'?
    (r.menarche==='before'?'Menarş öncesi hızlı büyüme olasılığını değerlendirin.':r.menarche==='recent'?'Menarş sonrası ilk iki yılda boy değişimini izleyin.':'Menarş zamanını ve boy uzamasını birlikte değerlendirin.'):
    'Erkeklerde büyüme atağı daha geç olabilir. Seri boy ölçümlerini ve pubertal gelişimi kontrol edin.';
  const conflict=(r.growth==='mature'&&((r.risser!==null&&r.risser<=2)||(r.sex==='female'&&r.menarche==='before')))||
    (r.growth==='growing'&&r.risser===5);
  const uncertain=!r.growth||conflict;
  const growthNote=uncertain?'Büyüme durumu belirsiz veya veriler uyumsuz. Boy hızı ve gerekirse el kemik yaşıyla doğrulayın.':puberty;
  const threshold=[10,25,45,50].some(t=>Math.abs(angle-t)<=3)?
    ['Karar sınırına yakın ölçümü aynı seviyelerde tekrar doğrulayın.']:[];
  const notes=[...threshold,history,growthNote];
  if(angle>=50||(angle>=45&&(r.growth==='growing'||progressing)))return plan('Omurga cerrahisi görüşü alın','Büyüme, ilerleme, denge ve belirtilerle birlikte seçenekleri değerlendirin. Açı tek başına ameliyat kararı verdirmez.',...notes);
  if(angle>=45)return plan('Omurga uzmanıyla erken görüşün','Büyüme durumunu ve ilerlemeyi netleştirin. Cerrahi görüş gerekliliğini belirtilerle birlikte değerlendirin.',...notes);
  if(uncertain)return plan('İskelet olgunluğunu netleştirin',...notes,angle>=25||progressing?'Korse değerlendirme fırsatını kaçırmamak için çocuk omurga uzmanıyla erken görüşün.':'İzlem zamanını klinik değerlendirmeyle belirleyin.');
  if(r.growth==='mature')return plan('Büyüme sonrası izlem',...notes,'İlerleme, denge ve yakınmalara göre uzman kontrolü planlayın. Büyüme dönemine ait korse ölçütlerini otomatik uygulamayın.');
  if(angle>=25||(angle>=20&&progressing))return plan('Korse açısından uzman değerlendirmesi','Eğrinin esnekliği, kalan büyüme ve ilerleme ile birlikte değerlendirin. Skolyoza özgü egzersiz için eğitimli fizyoterapistle görüşün.',...notes);
  return plan('Büyüme döneminde izlem',...notes,'Genellikle 4–6 ay içinde klinik kontrolü görüşün. Hızlı büyüme veya ilerlemede daha erken değerlendirin. Grafi gerekliliğine hekim karar verir.');
}
