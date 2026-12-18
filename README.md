# CobbAI

Hekim ve fizyoterapistler için omurga ve ayak grafisi ölçüm uygulaması. Ana akış: görüntü yükleme → AI veya manuel ölçüm → kontrol ve rapor. Hasta ve yakınları için bilgilendirme ve egzersiz sayfaları ayrıca bulunur.

## Kullanım

**Risser evresi ve klinik yol haritası** hasta çubuğunun altında yer alır. [Hekim ve hasta modülleri, veri işleme ve yayına hazırlık](docs/CLINICAL_REVIEW.md) ile [sentetik Cobb karşılaştırmalarına](docs/LOCAL_COBB.md) bakın. Yeni sayfalar Türkçedir. Gerçek hasta kullanımı için klinik doğrulama yapılmamıştır.

1. Hekim girişini ve inceleme türünü seçin.
2. JPEG/PNG yükleyin (en fazla 20 MB). Arşive kayıt için hasta kodu ve çekim tarihi girin. Hasta yaşı ve cinsiyeti isteğe bağlıdır.
3. Tek bir dik ve ortalanmış tam omurga grafisi (AP/PA) yüklendiğinde **Otomatik Cobb ölçümü** cihaz üzerinde başlar. API anahtarı gerekmez. Model yeterince tutarlı işaretler bulamazsa **Manuel Cobb ölçümü** ile üst ve alt son plağa ikişer nokta yerleştirin.
4. **Komşu omurları karşılaştır** ile bir üst veya alt seviyenin açıyı ne kadar değiştirdiğini inceleyin. Bir satıra dokunarak çizgileri grafide kontrol edin. **Otomatik seçime dön** ilk işaretleri geri getirir.
5. **Noktaları kontrol et ve düzenle** ile ölçümü düzenleyiciye aktarın. Noktaları sürükleyerek veya hassas koordinatlarla düzeltin ve raporu açın. **Gemini ile çevrimiçi analiz** ayrı bir seçenektir ve onam gerektirir. Bu analizde çizgiler **Endplate Düzenle** ile düzeltilebilir.
6. **Hasta bazlı ölçüm arşivi** bölümünde grafi görünümünü, ölçüm etiketini ve omur seviyelerini kontrol edip **Ölçümü kaydet** seçeneğini kullanın. Farklı tarihlerdeki kayıtları aynı hasta, görünüm ve ölçüm etiketiyle karşılaştırın. Ayak kayıtlarında taraf da eşleşmelidir. Gösterilen sayısal fark tek başına klinik değişim kanıtı değildir.
7. Başka bir hastaya geçerken **Yeni hasta** düğmesini kullanın. Bu işlem açık incelemeyi, hasta kodunu ve geçici oturum karşılaştırmalarını temizler. Kaydedilmiş arşivi veya eski cihaz kayıtlarını silmez.

Manuel araçta **Yeni Cobb ölçümü** ile aynı görüntü üzerinde en fazla altı ölçüm oluşturup vertebra seviyelerine göre adlandırabilirsiniz. **Etkin ölçüm** listesinden düzenlemek istediğinizi seçin. Büyüteç 2× ve negatif görünüm nokta yerleştirmeyi kolaylaştırır; kaynak görüntünün çözünürlüğünü arttırmaz. Aracı kapatıp yeniden açmak çizimleri korur. Tamamlanmış ölçümler, etiketleriyle birlikte ölçümlü PNG'ye ve **Manuel raporu aç** üzerinden PDF/yazdırma çıktısına aktarılır. Eksik veya uçları çakışan çizimler sonuçlara eklenmez. Yerel modelden aktarılan ölçümler raporda kaynaklarıyla belirtilir.

**Projeyi indir**, işlenmiş görüntüyü, çizimleri, ölçüm adlarını, hasta kodunu, çekim tarihini, isteğe bağlı hasta bilgilerini, görüntü ayarlarını ve rapor notunu tek JSON dosyasında saklar. **Proje aç** ile daha sonra devam edebilirsiniz. Bu dosya, arşiv yedeğinden farklıdır: görüntü ve kullanıcı bilgileri içerir, şifreli değildir ve kendiliğinden sunucuya gönderilmez. Görüntünün üzerinde yazan bilgiler de dosyada kalır. Tarayıcıyı yenilemeden/kapatmadan önce projeyi indirin; çizimler otomatik kalıcı depolanmaz. İçe aktarmada 8 MB dosya sınırı, raster boyutları ve çizim koordinatları doğrulanır. Bozuk dosya veya değişimi iptal etme, açık çalışmayı korur.

Yeni arşiv hasta kodu bazındadır ve yalnızca açıkça kaydedilen ölçümleri içerir. Eski sürümün hasta kodu olmayan cihaz kayıtları ayrı tutulur; bunlara otomatik yeni kayıt eklenmez ve bunlar yeni arşive otomatik atanmaz. DICOM/HEIC doğrudan desteklenmez; JPEG/PNG olarak dışa aktarılmalıdır.

## Ölçüm hassasiyeti

[Yerel modelin yöntemi, sınırları ve sentetik örneklerdeki testleri](docs/LOCAL_COBB.md) belgelenmiştir. Deneysel ön ölçüm hekim kontrolü gerektirir. Uygulama grafi yönünü ve anatomik omur adlarını doğrulamaz.

**Son plakları karşılaştır** bölümünde seçilen iki omuru büyütülmüş olarak inceleyin. **Çizgileri gizle** ile alttaki grafiyi kontrol edin. Listeler her adayın ilgili son plağının yataya göre eğimini gösterir. Saat yönü pozitiftir. Üst ve alt omuru değiştirerek farklı çiftleri deneyebilir ve otomatik seçime dönebilirsiniz.

**Çizgi açısını ayarla** ile manuel düzenleyicide her çizgiyi merkezi sabit kalacak şekilde 0,1° veya 1° döndürün. Geri al ve ileri al kullanılabilir. İnce ayar adımı, ölçümün doğruluk sınırını göstermez. Dik eğrilerde hata büyük olabilir. Otomatik uyarılar düzenleyiciye, proje dosyasına ve rapora da aktarılır.

Uygulama omurga grafisini cihazda hazırlar. Görüntüyü kırpmadan, en fazla 4 milyon piksel ve kenar başına 4.096 piksel olacak şekilde işler. Dosya boyutuna göre PNG veya JPEG kullanır. Yalnızca ayrı bir çevrimiçi analiz başlatılırsa sunucu için küçük bir kopya hazırlanır.

**Noktaya odaklan** seçili noktayı büyütüp ortalar. Ok tuşları noktayı 1 piksel, Alt + ok 0,1 piksel, Shift + ok 10 piksel taşır. Alt piksel ayarı görüntüye yeni ayrıntı eklemez. Uçlardan birinin 1 piksel kayması için gösterilen değer, çizginin uzunluğuna bağlı yaklaşık açısal duyarlılıktır. Klinik belirsizliği ölçmez.

Hesap, kare piksel varsayımıyla iki çizgi arasındaki küçük açıyı (0–90°) 0,1° basamakla gösterir. Oranı bozulmuş görüntülerde veya 90° üstü açıyı ayırt etmek için kullanmayın. Bir pikselden kısa çizgiler ve üst çizginin orta noktası alttakinin üzerinde olmayan ölçümler geçersizdir.

Gemini tahmini ile görüntü üzerindeki çizgiler arasında 5° üzerinde fark varsa uygulama uyarır. Bu eşik yazılım kontrolü için kullanılır. **Çizgileri kontrol et** ile uçları doğrulayıp kaydedin. Bu işlem sonrasında raporda elle düzeltilmiş değer yer alır. Testler sentetik görüntüler ve bilinen açılarla yapılmıştır. Klinik doğruluk için uzman değerlendirmesi gerekir.

## Kayıt ve yedekler

Arşivde **Takip grafiği** ile aynı hasta kodu, inceleme türü, çekim yönü, ölçüm adı ve ayak için aynı taraftaki kayıtları görebilirsiniz. Çekim yönü ve gerekli taraf bilgisi belli olmalıdır. Son 12 ay filtresi serideki en son çekimi temel alır. **Aynı yöntem** seçilen kaydın ölçüm yöntemine göre süzer. **Seçili seri CSV** yalnızca ekrandaki ölçümleri hasta koduyla indirir ve notları dışarıda bırakır. Aynı tarihte birden fazla ölçüm varsa grafikte noktalar çizgiyle birleştirilmez.

- Arşiv bu tarayıcının yerel deposundadır; şifreli bir hasta veritabanı veya cihazlar arası eşitleme hizmeti değildir. Hasta adı yerine özel bir kod kullanın. Görüntüler, dosya adları ve kimlik bilgileri arşive otomatik eklenmez; notlara yazılan içerik kaydedilir.
- 500 kayıt ve 2 MB UTF-8 yedek sınırı vardır. CSV araştırma/tablolaştırma için; JSON ise eksiksiz yedek ve geri yükleme içindir. CSV geri yüklenmez.
- Yedek yükleme doğrulanır ve mevcut kayıtlarla birleştirilir. Aynı kayıt tekrar eklenmez. Aynı kimlikte farklı içerik veya bozuk veri varsa işlem durur ve mevcut kayıtlar korunur.
- **Tüm Verileri Sil** arşivi, eski cihaz geçmişini, önbelleği ve uygulamanın kayıtlı tercih/onamlarını da temizler. Önce yedek alın. Tarayıcı verilerini temizlemek veya başka tarayıcıya geçmek de yerel arşive erişimi etkiler.

Benzer ürünlerin resmî belgeleriyle özellik karşılaştırması ve bu sürümdeki uygulama kararları: [özellik araştırması](docs/FEATURE_RESEARCH.md).

## Yerel geliştirme

Node.js 22 veya üzeri önerilir.

```sh
npm ci
npm run dev
```

Vite yalnızca ön yüzü çalıştırır. İsteğe bağlı Gemini analizi için `/api/analyze-spine` ve `/api/analyze-foot` sunucu işlevleri ile sunucuda `GEMINI_API_KEY` gerekir. Anahtarı istemci koduna eklemeyin. Yerel otomatik ve manuel Cobb ölçümleri yalnızca ön yüzle çalışır.

Vercel üzerinde geliştirme/yayınlama için CLI kurulumu önerilir: `npm i -g vercel`. Böylece `vercel env pull`, `vercel dev`, `vercel deploy` ve `vercel logs` kullanılabilir. Yayınlama ayrıca yapılmalıdır.

## Doğrulama

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e -- --workers=1
```

Tarayıcı testi komutu önce üretim derlemesini oluşturur, ardından masaüstü ve mobil boyutlarda bu derlemeyi sınar. Sentetik görüntüler ve sabit API yanıtları kullanılır. Yükleme, onam, rapor, manuel ölçüm, klinik panel, hasta rehberi, işlem iptali ve yeni hastaya geçiş kontrol edilir. Test sunucusu 5187 numaralı portu kullanır. Statik denetim için `npm run lint` çalıştırın.

Bu kontroller yazılım davranışını doğrular; klinik ölçüm doğruluğunu gösteren hasta serisi doğrulaması ayrı bir çalışmadır.
