import type { Lang } from './i18n';

const labels = {
  tr: {
    adjust:'Çizgi açısını ayarla',upper:'Üst çizgi',lower:'Alt çizgi',rotation:'Çizgi merkezi sabit kalır. + saat yönünde, − ters yönde döndürür.',
    undo:'Geri al', redo:'İleri al', fit:'Ekrana sığdır', pan:'Görüntüyü kaydır', draw:'Nokta yerleştir',
    export:'Ölçümlü PNG indir', expand:'Tam ekran', collapse:'Küçült', close:'Manuel ölçümü kapat', reset:'↺ Sıfırla (R)',
    hint:'Önce üst, sonra alt çizginin uçlarını işaretleyin. Noktayı sürükleyin veya ok tuşlarıyla 1 piksel, Alt + ok ile 0,1 piksel taşıyın.',
    points:['Üst sol','Üst sağ','Alt sol','Alt sağ'], coordinates:'Noktaları hassas düzenle', loading:'Görüntü yükleniyor…',
    invalid:'İki nokta aynı yerde olamaz. Son plak çizgilerini kontrol edin.', exportError:'Görüntü dışa aktarılamadı. Tekrar deneyin.',
    zoomIn:'Yakınlaştır', zoomOut:'Uzaklaştır',
  },
  en: {
    adjust:'Adjust line angle',upper:'Upper line',lower:'Lower line',rotation:'The midpoint stays fixed. + rotates clockwise, − counterclockwise.',
    undo:'Undo', redo:'Redo', fit:'Fit image', pan:'Pan image', draw:'Place points',
    export:'Download measured PNG', expand:'Full screen', collapse:'Exit full screen', close:'Close manual measurement', reset:'↺ Reset (R)',
    hint:'Mark the upper endpoints, then the lower ones. Drag to refine or use arrows for 1 pixel and Alt + arrows for 0.1 pixel.',
    points:['Upper left','Upper right','Lower left','Lower right'], coordinates:'Refine point coordinates', loading:'Loading image…',
    invalid:'Two points cannot overlap. Check the endplate lines.', exportError:'Image export failed. Please try again.',
    zoomIn:'Zoom in', zoomOut:'Zoom out',
  },
  ar: {
    adjust:'تعديل زاوية الخط',upper:'الخط العلوي',lower:'الخط السفلي',rotation:'يبقى المركز ثابتاً. + مع عقارب الساعة و − عكسها.',
    undo:'تراجع', redo:'إعادة', fit:'ملاءمة الصورة', pan:'تحريك الصورة', draw:'وضع النقاط',
    export:'تنزيل PNG بالقياسات', expand:'ملء الشاشة', collapse:'تصغير', close:'إغلاق القياس اليدوي', reset:'↺ إعادة (R)',
    hint:'حدّد طرفي الخط العلوي ثم السفلي. اسحب النقطة أو حرّكها بالأسهم بمقدار بكسل واحد أو مع Alt بمقدار 0.1 بكسل.',
    points:['أعلى يسار','أعلى يمين','أسفل يسار','أسفل يمين'], coordinates:'تعديل إحداثيات النقاط', loading:'جارٍ تحميل الصورة…',
    invalid:'لا يمكن أن تتطابق النقطتان. راجع خطوط الصفائح النهائية.', exportError:'تعذر تصدير الصورة. حاول مجدداً.',
    zoomIn:'تكبير', zoomOut:'تصغير الصورة',
  },
};
export const getWorkbenchCopy = (lang:Lang) => labels[lang] ?? labels.en;
