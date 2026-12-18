# Skolyoz değerlendirmesi ve hasta rehberi

## Kullanım

Hekim ekranında hasta çubuğuna yaşı ve cinsiyeti girin. **Risser evresi ve klinik yol haritası** panelini açın. Görüntü varsa pelvis alanını kaydırarak inceleyin. Orijinal grafide her iki kresti kontrol edin. Görüntü kesikse veya kısmi kaynaşma varsa belirsiz bırakın. Risser için otomatik görüntü modeli yoktur. [ACR sınıflaması](https://www.acr.org/Data-Science-and-Informatics/AI-in-Your-Practice/AI-Use-Cases/Use-Cases/Scoliosis) esas alınır. Ortak sınırda %50 ikinci evreye dahildir. [Büyüme değerlendirmesi](https://pmc.ncbi.nlm.nih.gov/articles/PMC5662865/) için tek başına Risser yeterli değildir.

Uyarı bulgularını önce değerlendirin. Yeni kuvvet kaybı, idrar veya dışkı kontrolünde değişiklik ve ciddi solunum sıkıntısı acil değerlendirme akışını açar. [Çocukluk çağı uyarı bulguları](https://www.coventryrugbygpgateway.nhs.uk/pages/scoliosis-paediatric/) ve [Sheffield Children’s NHS](https://www.sheffieldchildrens.nhs.uk/download/1721/acute-injury-and-orthopaedics/64216/4-24-back-pain.pdf) kaynakları incelendi. Form acil triyaj hizmeti sunmaz.

Ayakta grafide ana eğrinin doğrulanmış açısını girin. Ölçüm ekranından aktarmak doğrulama yerine geçmez. Sadece aynı eğriyi, benzer çekim ve uç seviyelerle karşılaştırın. 5° ve üzerindeki artış ikinci okuma uyarısı verir. Karar eşiklerine ±3° yakınlık uyarısı uygulama içi bir önlemdir. Ölçüm belirsizliği veya kılavuz eşiği olarak yorumlanmamalıdır.

## Hekim görüşmesi

- [SRS adölesan idiyopatik skolyoz](https://www.srs.org/Patients/Conditions/Scoliosis/Idiopathic-Scoliosis) ve [büyüme göstergeleri](https://etext.srs.org/professionals/online-education-and-resources/conditions-and-treatments/adolescent-idiopathic-scoliosis) doğrultusunda 10–18 yaşta doğrulanmış idiyopatik eğrilik için ayrı akış bulunur. Cinsiyet yalnızca büyüme öyküsünde sorulacak konuları etkiler. Tedavi seçimini belirlemez. Daha küçük çocuklar, erişkinler ve farklı nedenli eğriliklerde aynı eşikler kullanılmaz.
- [SRS izlem](https://www.srs.org/Patients/Diagnosis-And-Treatment/Observation), [SRS korse](https://www.srs.org/Patients/Diagnosis-And-Treatment/Bracing), [SOSORT 2016, yayın 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5795289/) ve [SRS cerrahi](https://www.srs.org/Patients/Diagnosis-And-Treatment/Surgery) kaynaklarıyla hazırlanan görüşme başlıkları kullanılır. Büyüme sürerken 25° civarında veya 20° üzerindeki ilerlemede korse değerlendirmesi, 45–50° civarında uzman görüşü gündeme gelir. Klinik risk varsa daha erken değerlendirme gerekebilir. Sonraki grafi tarihi otomatik atanmaz. [2026 S2k yayını](https://pubmed.ncbi.nlm.nih.gov/41592578/) da gözden geçirildi. Bu form herhangi bir kılavuzun eksiksiz uygulaması veya onaylanmış risk skoru değildir.
- Kişisel takip verileri panelden rapora, arşive veya çevrimiçi analize otomatik eklenmez. Tarayıcıdaki proje ve arşiv araçları ayrı çalışır. Hekim kutusu beyana dayanır, meslek doğrulaması sağlamaz.

## Hasta sayfaları

Hasta merkezinden `/?care=patient` öneriler ve yazdırılabilir soru listesine, `/?care=exercise` etkileşimli nefes molasına gider. Yeni sayfalar Türkçedir. Eski egzersiz bağlantısı bu sayfaya yönlenir. Dört 15 saniyelik bölüm bir arayüz tercihidir. Egzersiz dozu veya nefes temposu belirtmez. Sekme arka plana geçtiğinde sayaç durur.

[Johns Hopkins Schroth açıklaması](https://www.hopkinsmedicine.org/health/conditions-and-diseases/scoliosis/schroth-method-for-scoliosis) uyarınca eğrinin anatomik tarafı, rotasyon ve bireysel ihtiyaçlar birlikte değerlendirilmelidir. Uygulama grafiden sağ-sol çıkarmaz. Kişisel seçenek tek eğri ve daha önce fizyoterapistin öğrettiği hedefi hatırlatmak içindir. Çift eğriler, ameliyat sonrası ve yön belirsizliği kapsam dışıdır.

## Yayın öncesi

1. Yönlü nefes için varsayılan görünüm iki kurmaca örnekle sınırlıdır. Gerçek veri sorumlusu unvanını `VITE_CARE_CONTROLLER`, hak başvuru kanalını `VITE_CARE_CONTACT` olarak yapılandırın. Bunlar istemcide görünür. Gizli anahtar girilmez. Gerçek kuruluş metni, klinik içerik, küçükler için temsil ve onam süreçleri incelenip onaylandıktan sonra `VITE_CARE_APPROVED=true` ile yeniden derlenir. Bu bayrak yalnızca kişiselleştirme ekranını yönetir.
2. [KVKK aydınlatma yükümlülüğü](https://www.kvkk.gov.tr/Icerik/2033/Aydinlatma-Yukumlulugu-), [özel nitelikli veri rehberi](https://www.kvkk.gov.tr/Icerik/8183/Ozel-Nitelikli-Kisisel-Verilerin-Islenmesine-Iliskin-Rehber) ve [18.02.2026 tarihli 2026/347 sayılı ilke kararı](https://www.kvkk.gov.tr/SharedFolderServer/CMSFiles/MTZhMTAzOTk2NWEwZjI.pdf#page=19) çerçevesinde bilgilendirme ve rıza ayrıdır. Çekilme, kişisel seçimleri ve oturumu temizler. Bu sürüm kalıcı rıza kanıtı tutmaz. Kurumun hukuki dayanağı, ispat, saklama ve silme yöntemi ile veli yetkisi doğrulamasını ayrıca belirlemesi gerekir.
3. Çevrimiçi Gemini seçeneği mevcut ayrı bir özelliktir. Genel bildirimi açmak aktarım izni vermez. Önceki grafi için de ayrı izin gerekir. Tarayıcı onayı hukuki aktarım dayanağını tek başına oluşturmaz. Erişim kayıtları, yerel arşiv, raporlar, hizmet sağlayıcılar ve olası yurt dışı aktarımları kuruluş özelinde incelenmelidir.
4. Gerçek hasta kullanımından önce temsili bağımsız klinik veriyle ölçüm doğrulaması, uzman içerik denetimi, tıbbi cihaz mevzuatı, model lisansı, mahremiyet ve güvenlik değerlendirmesi gerekir. Hukuki sorumsuzluk veya sıfır risk taahhüdü verilmez.
