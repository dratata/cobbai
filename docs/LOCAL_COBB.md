# Cihazda otomatik Cobb ön ölçümü

## Kullanım ve sınırlar

Omurga sekmesinde tek bir tam omurga grafisi (AP/PA, dik ve ortalanmış, JPEG veya PNG) yükleyin. Model görüntünün yönünü, anatomik seviyeleri veya grafi türünü doğrulamaz. Yan grafi, birden çok görünüm, kırpılmış omurga, ters renkler, perspektif bozulması ve cerrahi malzeme hatalı sonuçlara yol açabilir. Araç kare piksel varsayar ve yalnızca 0–90° arasındaki küçük açıyı verir. Daha büyük açılar için uygun değildir.

- Numaralar yukarıdan aşağıya bulunan adayların sırasıdır. Eksik veya fazladan aday olabilir.
- Mavi çizgi üst omurun üst son plağını, pembe çizgi alt omurun alt son plağını gösterir. Önerilen tek çift değiştirilebilir. Otomatik seçime dönülebilir.
- **Noktaları kontrol et ve düzenle** ile dört köşe düzenleyiciye aktarılır. Farklı eğriler için ayrı ölçümler eklenebilir. Rapor ve arşivde yerel modelin katkısı belirtilir. Takip için doğruladığınız anatomik seviyeleri etiket olarak girin.
- Tutarsız işaretlerde açı gösterilmez. Model çalışmazsa **Yerel ölçümü yeniden dene** veya **Elle ölç** seçeneklerini kullanın. Sistem otomatik olarak çevrimiçi analize geçmez.
- Bu deneysel araç gerçek hasta serilerinde klinik olarak doğrulanmadı. Geçerli görünen bir sonuçta dahi yanlış uç omur seçimi veya hatalı son plak çizimi olabilir. Raporlamadan önce hekim kontrolü gerekir.

## 18 Aralık 2026 · Komşu omurlar ve yüksek açılarda ikinci kontrol

**Komşu omurları karşılaştır** her satırda yalnızca bir ucu bir seviye değiştirir. Açı ve mevcut seçime göre fark, grafideki dört noktadan hesaplanır. Satırı seçince çizgiler güncellenir. Komşu seçimler 25° sınırının farklı taraflarına düşüyorsa uyarı panel açılmadan da görünür. Tek noktadaki bir piksel kaymanın gösterilen etkisi geometrik bir üst sınırdır. Bu değer ve kadraj farkı klinik hata tahmini olarak kullanılamaz.

52–82° arasında, daha önce düzeltilmemiş ve en az 14 omuru eşleşmiş adaylarda iki ucun çevresinde ve omurga boyunca disk kenarlarının daha dik eğimi destekleyip desteklemediği incelenir. Olağan ölçümlerde bu ek kontrol için eğri içinde geniş bir aralık gerekir. Çizgi başına düzeltme en çok 2° olur. İlk eksen kontrolünde elenen adaylar için dört ve altı kadrajda aynı uçların, en fazla 3° açı farkının ve iki geniş kadrajda da uçların bulunması gerekir. Görüntü desteği yeterliyse çizgi başına en fazla 3° düzeltme ile uyarılı ön ölçüm verilir. Çok dik, eksenleri uyumsuz ve kadraj farkı yüksek adaylar yine elenir. Geliştirme sırasında bu son kural gevşetilince 017976.jpg için 57,37° yerine 73,3° çıkmıştı.

### Önceki sürümle karşılaştırma

[Spinal-AI2024](https://github.com/Ernestchenchen/Spinal-AI2024) sentetik JPEG görüntülerindeki en büyük açı referans alındı. Aynı ONNX kadraj çıktıları ve 512 × 512 görüntü pikselleriyle iki sürüm karşılaştırıldı. Geliştirme grubu önceki denemelerin pozitif etiketli birleşimidir. [376 farklı dosya ve önceki sonuçlar](cobb-before-axis.jsonl) üçüncü alt gruptan açı aralıklarına göre ayrıldı. Bu dosyalarda ilk karşılaştırmadan sonra çok dik açılardaki ret kuralı yeniden etkinleştirildi ve kısa eşleşme uyarısı eklendi. Sonuçlar bu nedenle bağımsız klinik doğrulama sayılmaz. Model eğitimiyle örtüşme dışlanamaz.

Ortalama mutlak hata (MAE) yalnızca sonuç veren grafileri içerir. İşaretli fark ölçümden referans çıkarılarak hesaplandı. Negatif değer eksik ölçümü gösterir.

| Grup | Ölçülen önce → sonra / toplam | MAE önce → sonra | Yeni işaretli fark | Yeni en büyük hata |
|---|---|---|---|---|
| Geliştirme | 3.225 → 3.229 / 3.696 | 1,986° → 1,984° | −0,061° | 16,01° |
| Geliştirme <25° | 2.078 → 2.078 / 2.169 | 1,632° → 1,632° | +0,246° | 13,98° |
| Geliştirme >60° | 180 → 184 / 412 | 3,423° → 3,348° | −1,548° | 14,00° |
| Ek kontrol | 320 → 320 / 376 | 2,170° → 2,141° | −0,267° | 19,67° |
| Ek kontrol <25° | 178 → 178 / 190 | 1,725° → 1,725° | +0,242° | 6,16° |
| Ek kontrol >60° | 37 → 37 / 71 | 3,071° → 2,825° | −0,828° | 8,30° |

Geliştirme grubunda her iki sürümün sonuç verdiği aynı 180 yüksek açılı grafide yeni MAE 3,359° oldu. Yeni ölçülen dört grafide mutlak hatalar 1,03°, 6,72°, 1,89° ve 1,78° idi. Bazı eski ölçümler kötüleşti. Örneğin 011146.jpg için hata 7,93° iken 8,63° oldu.

Ek kontroldeki 71 yüksek açılı grafi ayrıca Chrome üzerinden yüklendi. Tüm sonuçlar çevrimdışı karşılaştırmayla eşleşti. Harici istek görülmedi. 31 geometri ve 3 tutarlılık reddi vardı. 37 ölçümün 25'i eksik, 12'si fazlaydı. 5° içinde kalanların sayısı 27'den 29'a çıktı. Yalnızca 011988, 009585 ve 011969 değişti. 25° altındaki 178 ölçümün 95'i fazla, 82'si eksik, biri referansla aynıydı. Düşük açı tahminleri bu sürümde değişmedi.

En büyük hata 008821.jpg dosyasındaydı. Referans 50,27°, sonuç 30,6° idi. Yalnızca 12 aday eşleşti ve kadraj aralığı 10,2° idi. 14'ten az aday ve 8° üstü fark birlikte görülürse olası eksik işaretler için elle ölçüm uyarısı gösterilir. Uyarı düzenleme ve raporda korunur. Bu örnekte otomatik açı hatası devam ediyor.

5175 portundaki yerel önizlemede tüm ek grubu veya yalnızca yüksek açılı son 71 dosyayı yeniden çalıştırmak için

```sh
node scripts/check-local-cobb.mjs Spinal-AI2024-subset3 Cobb_spinal-AI2024-train_gt.txt list 376 docs/cobb-before-axis.jsonl
node scripts/check-local-cobb.mjs Spinal-AI2024-subset3 Cobb_spinal-AI2024-train_gt.txt list 71 docs/cobb-before-axis.jsonl 305
```

## 13 Aralık 2026 · Yüksek eğimli uçların kontrolü

Önceki grubun en büyük hatası 006274.jpg dosyasında görüldü. [Spinal-AI2024](https://github.com/Ernestchenchen/Spinal-AI2024) işaretlerinde yaklaşık −43° olan üst plağın yakınındaki kısa aralıklı iki omur, model kadrajlarının çoğunda ayrılamadı. Seçilen üst eğim yaklaşık −31°, alt eğim +27° idi. Referans alt eğim yaklaşık +32° idi. 4,8° kadraj aralığı bu ortak yanılmayı göstermedi. Eski 58,3° tahmini 60° kenar kontrolünün altında kalıyordu. Yeni 63,3° ölçümü, 75,18° referanstan hâlâ 11,88° düşüktür. Otomatik işaretlerin elle doğrulanması gerekir.

- 52° ve üzerinde omur aralığı, gövde ekseni ve komşu merkezlerin teğeti incelenir. Bir uçta üç bulgu ve görüntü kenarı daha dik yönü birlikte desteklediğinde aynı son plak en çok 5° döndürülebilir. İlk açı saklanır. Bu durumda uyarı gösterilir. Görüntü düzeltmesi yoksa iki uçta eksen ve teğet desteği, düşük genel eksen sapması ve yerel açıklık, gözlenen kadraj sınırları içinde kalibrasyona izin verebilir.
- Düşük açılardaki katsayılar 5–28° ilk tahminli 1.615 geliştirme örneğinde standartlaştırılmış doğrusal regresyonla yeniden hesaplandı. Omur aralığı değişkenliği, eğim dağılımı, eksen farklarının eğimle ilişkisi ve model skorları eklendi. Mevcut çizgi başına 1° kalibrasyon sınırı 25° ve altında korunur. Yeni vaka için referans ve dosya adı kullanılmaz.
- Sekiz kadrajda eski yöntem başarısızsa seçili uyuşmazlıklarda altılı 28 alt küme taranır. En az yedi kabul, aynı anatomik uçlar, en çok 3° alt küme farkı ve sekiz kadrajın tümünde uçların bulunması gerekir. Uç başına birden çok aykırı eğim ve 18° üstü ham fark reddedilir. Boşlukta ek omur desteği aranır. Uçları elle kontrol etme uyarısı korunur. Bazı boşluklarda bir kadraj çifti denetimi ile altı veya daha fazla tutarlı tek kadraj çıkarma denetimi de yeterlidir.

### Sonuçlar

Referans her görüntüdeki en büyük etikettir. Önceki ve yeni sürüm için aynı yerel ONNX kadraj çıktıları kullanıldı. Görüntü kontrolü 512 × 512 JPEG dosyalarının RGBA piksellerinde yeniden çalıştırıldı. Bu çevrimdışı karşılaştırma tüm sayfayı ve yükleme kalitesi filtrelerini içermez. 006274, 001529 ve 000715 Chrome yükleme akışında ayrıca doğrulandı. API isteği olmadı. Eksik sonuçlar MAE hesabına katılmaz.

| Grup | Sonuç veren / toplam | MAE önce → sonra | Aynı grafilerde yeni MAE | Yeni ortalama işaretli fark | Yeni en büyük mutlak hata |
|---|---|---|---|---|---|
| Geliştirme | 2.387 → 2.400 / 2.779 | 1,984 → 1,968° | 1,968° | −0,049° | 16,01° |
| Geliştirme <25° | 1.511 → 1.517 / 1.579 | 1,629 → 1,621° | 1,620° | +0,197° | 13,98° |
| Geliştirme >60° | 110 → 113 / 290 | 3,507 → 3,244° | 3,294° | −1,480° | 14,00° |
| İlk kontrol | 209 → 210 / 230 | 2,483 → 2,466° | 2,467° | −0,688° | 11,71° |
| İlk kontrol <25° | 86 → 86 / 90 | 1,723 → 1,738° | 1,738° | +0,147° | 5,79° |
| İlk kontrol >60° | 28 → 29 / 45 | 4,061 → 3,759° | 3,811° | −1,599° | 11,71° |
| Son kontrol | 614 → 615 / 687 | 1,903 → 1,895° | 1,895° | +0,076° | 12,64° |
| Son kontrol <25° | 474 → 475 / 500 | 1,652 → 1,647° | 1,648° | +0,423° | 9,08° |
| Son kontrol >60° | 38 → 38 / 77 | 3,754 → 3,701° | 3,701° | −2,126° | 11,40° |

Geliştirme grubu önceki 230 örneği de içerir. Alt grup 1'den [ilk 230 örnek](cobb-before-peak-hold7.jsonl) ara geliştirmede gözden geçirildi. Ardından aynı alt gruptan ayrılan [687 farklı örnek](cobb-before-peak-final7.jsonl) son kontrol için kullanıldı. Her iki liste veri kaynağının eğitim bölümündendir. Eğitim örtüşmesi dışlanamaz. Gerçek klinik doğrulama veya toplumdaki başarı oranı çıkarılamaz.

Son kontrolde düşük açılarda 283 fazla, 192 eksik ölçüm oldu. 2° içinde kalanlar 305'ten 315'e çıktı. 25° sınırının yanlış tarafında kalan sonuçlar tüm grupta 12'den 11'e indi. Yüksek açılarda 24 eksik, 14 fazla sonuç vardı. Yalnız 000019.jpg değişti. Eşleşen düşük açılarda mutlak hatanın ortalama değişimi −0,004° oldu. 10.000 eşleşmiş yeniden örnekleme ile yaklaşık %95 aralık −0,021° ile +0,012° arasındaydı. Düşük açılardaki küçük fark ve yüksek açıdaki tek örnek, güvenilir bir klinik iyileşme göstermeye yetmez.

Yerel önizleme 5175 portundayken sentetik dosyalarla tarayıcı karşılaştırması

```sh
node scripts/check-local-cobb.mjs Spinal-AI2024-subset1 Cobb_spinal-AI2024-train_gt.txt list 687 docs/cobb-before-peak-final7.jsonl
node scripts/check-local-cobb.mjs Spinal-AI2024-subset1 Cobb_spinal-AI2024-train_gt.txt list 500 docs/cobb-before-peak-final7.jsonl
node scripts/check-local-cobb.mjs Spinal-AI2024-subset1 Cobb_spinal-AI2024-train_gt.txt list 77 docs/cobb-before-peak-final7.jsonl 610
```

## Önceki sürüm · Hatanın yönünü dikkate alan sürüm

İşaretli fark, uygulamanın ölçümünden grafideki en büyük referans açının çıkarılmasıyla bulunur. Pozitif değer fazla, negatif değer eksik ölçümdür. Zıt işaretli hatalar ortalamada birbirini götürebilir. Bu nedenle ayrıca ortalama mutlak hata (MAE), eşleşen grafilerin MAE değeri, en büyük hata ve ölçülebilen grafi sayısı izlenir. Ekrandaki **Düzeltme** ilk tahminden son ölçüme olan değişimdir. Hastanın gerçek ölçüm hatası bilinmez.

### Nasıl çalışır?

- Standart altı kadrajda kabul edilen ölçümlerde omur merkezlerine bir doğru uydurulur. Merkezlerin bu doğrudan uzaklıkları, omurların tipik merkez aralığına bölünerek ölçekten bağımsız bir eğrilik göstergesi hesaplanır. Omur eğimlerinin değişimi, komşulara göre yumuşatılan kadraj tepe değerleri, uçlardaki teğetler ve omur oranları da kullanılır.
- Sentetik geliştirme verisinden doğrusal regresyonla öğrenilen katsayılar yerel koda dahildir. Hedef, referans açı eksi ilk tahmindir. Düşük ve orta açılar için ayrı katsayılar kullanılır. 25–35° arasında iki düzeltme kademeli olarak birleştirilir. 43–50° arasında düzeltmenin ağırlığı yarıya iner. 55° ve üzerinde ayrıca düzenlileştirilmiş regresyon tahminiyle kadraj tepe farkının yönü uyuşmalıdır. Açı grubunu belirlemek için yalnızca modelin tahmini kullanılır.
- Kalibrasyon için en az 14 aday, her uçta en az beş eşleşme ve en fazla 10° kadraj aralığı aranır. Yeni aşamada bir çizgiye en fazla 1° (25° ve altı) veya 2° (35° ve üstü) değişiklik uygulanabilir. Düzeltme ilk öneriyi ve gözlenen köşeleri kapsayan aralıkla sınırlıdır. İlk açı, değişim ve son açı panelde görünür. Başka bir çift seçildiğinde bu bilgiler kaldırılır.
- 60° ve üstünde önce görüntü kenarı kontrolü yapılır. Bir uçta iki güçlü kenar aynı yönde düzeltmeyi desteklerse ve iki uç çevresinden de destek varsa asimetrik düzeltme yapılabilir. Görüntüden düzeltilen sonuçta veya ek kontrollerle kurtarılan bir ölçümde regresyon tekrarlanmaz. Eksen uyarısı korunur.
- İlk kontrollerdeki boşluk, uç veya kadraj uyuşmazlığında uygun genişlikteki görüntüde iki ara kadraj daha denenebilir. Sekiz kadrajın en az altısında iki uç da eşleşmelidir. Yeni iki kadrajın ikisi de bu uçları desteklemelidir. Önceki kadraj çiftleri sırayla çıkarıldığında en az iki alt grupta aynı uçlar bulunmalı, geçerli açılar sekizli sonuçtan 3°'den fazla ayrılmamalıdır. Boşluk varsa arada omur kanıtı aranır. Başarısızlıkta elle ölçüm istenir.

### Ayrı tutulan son 230 grafi

Alt grup 2'den referans aralıklarına göre 90, 30, 65 ve 45 görüntü seçildi. Sayısal yöntem bu sonuçlara bakılmadan önce sabitlendi. Kaynak veri kümesi alt grup 2'yi eğitim bölümüne ayırır. CobbAI kalibrasyonunda bu dosyalar kullanılmadı. Tüm görüntüler aynı sentetik üretim yönteminden geldiği için klinik genelleme yapılamaz. [Dosya listesi ve önceki sürüm](cobb-before-directional.jsonl).

| Referans | Sonuç sayısı | İşaretli fark | MAE | Ortak sonuçlarda MAE | En fazla 5° hata |
| --- | ---: | ---: | ---: | ---: | ---: |
| ≤25° | 86 → 86 / 90 | +0,34° → +0,14° | 1,82° → 1,70° | 1,82° → 1,70° | 84 → 85 |
| >25° ve <40° | 29 → 29 / 30 | −1,13° → −1,16° | 2,37° → 2,28° | 2,37° → 2,28° | 29 → 29 |
| ≥40° | 72 → 74 / 110 | −2,30° → −2,07° | 3,98° → 3,73° | 3,98° → 3,80° | 51 → 52 |
| Bunların içinde ≥60° | 17 → 19 / 45 | −3,50° → −3,32° | 5,69° → 5,28° | 5,69° → 5,76° | 8 → 10 |
| Toplam | 187 → 189 / 230 | −0,91° → −0,93° | 2,74° → 2,59° | 2,74° → 2,60° | 164 → 166 |

25° ve altında 86 ölçümün 48'i fazla, 37'si eksik ve biri referansla aynıydı. En büyük hata 5,85° → 5,77° oldu. Tüm gruplarda ölçümün 25° sınırının referansa göre karşı tarafında kaldığı dosya sayısı 7 → 8 oldu. Yüksek açılarda 74 sonucun 56'sı eksik, 18'i fazlaydı. İki ek ölçüm 007494.jpg ve 006357.jpg için alındı. Mutlak hataları 0,32° ve 2,07° oldu. Ortak 72 yüksek açılı grafide 5° içinde kalanlar 51'den 50'ye indi. 60° ve üzeri ortak sonuçlarda MAE yükseldi.

006274.jpg için 75,18° referansa karşılık her iki sürüm 58,3° ölçtü. Ham kadraj aralığı 4,8° olmasına rağmen 16,88° eksik ölçüm vardı. Dört ana kadrajın tamamında seçilen üst plağın eğimi yaklaşık −29° ile −35°, altınki +25° ile +27° arasında kaldı. Bir geniş kadraj üst ucu eşleştiremedi. Bu örneğin incelemesinden sonra kullanıcıya gösterilen yüksek açı uyarısı 40°'den başlayacak şekilde değiştirildi. Görüntü tarama eşiği 60° olarak kaldı. Bu uyarı eşikleri klinik sınıflandırma amacı taşımaz.

### Geliştirme sonuçları

[Spinal-AI2024](https://github.com/Ernestchenchen/Spinal-AI2024/blob/main/README.md) sentetik görüntülerinden alt grup 5'teki 1.889, alt grup 4'teki 390 ve alt grup 3'teki 270 grafi geliştirme sırasında incelendi. Önceki bölümlemelerde de bildirilen, tek omur işaretli dört sıfır referans geliştirme karşılaştırmasından çıkarıldı. Diğer uç örnekler korundu. Alt grup 4 ve 3'te ilk denemelerde saptanan gerilemeler nedeniyle ayarlar değiştirildi. Bu iki grup da geliştirme verisidir.

| Referans | Sonuç sayısı | Ortalama işaretli fark | MAE | Ortak grafilerde MAE | En fazla 5° hata |
| --- | ---: | ---: | ---: | ---: | ---: |
| ≤25° | 1.413 → 1.425 / 1.489 | +0,25° → +0,21° | 1,77° → 1,62° | 1,77° → 1,62° | 1.367 → 1.400 |
| >25° ve <40° | 332 → 336 / 359 | −0,20° → −0,39° | 2,25° → 2,07° | 2,25° → 2,08° | 310 → 322 |
| ≥40° | 432 → 437 / 701 | −0,39° → −0,33° | 2,97° → 2,83° | 2,97° → 2,82° | 356 → 369 |
| Toplam | 2.177 → 2.198 / 2.549 | +0,05° → +0,01° | 2,08° → 1,93° | 2,08° → 1,93° | 2.033 → 2.091 |

017715.jpg için üst ve alt plak çizgileri, konumca en yakın işaretlere göre daha yataydı. 53,34° referansa karşılık ilk ölçüm 42,7°, düzeltilmiş ölçüm 45,9° oldu. Eksik ölçüm 10,64°'den 7,44°'ye indi. 015111.jpg için 58,05° referansa karşılık 77,2° → 70,8° elde edildi. 015442.jpg için 52,99° referansa karşılık 69° ölçüldü. 16,01° fazla ölçüm geliştirme grubundaki en büyük hata oldu. 009135.jpg için üç referans da 0,02° iken iki sürüm de 14° ölçtü. Bu kayıt istatistiklere dahildir.

Chrome'da üretim derlemesinin ölçüm kodu 230 kontrol grafisi ve geliştirme grubundaki 39 ek grafiyle çalıştırıldı. Tüm açı ve ret durumları kayıtlı model çıktılarına dayanan hesapla eşleşti. Harici istek veya API çağrısı gözlenmedi. Bu kontrol ölçüm koduna aittir. Her grafi için kullanıcı arayüzünün kalite filtresini kapsamaz.

## Önceki sürümde 25° ve altına öncelik veren yöntem

Kullanıcı açı grubunu seçmez. İlk eğim tahmini 27° altındaysa her kadrajda komşu gövdelerin yönlerine ayrı ayrı %5–11 ağırlık verilir. Eğrinin yönü ve uç omurları korunur. Başka bir eğri daha belirginse yerel tepeye katkısı 1,5° ile sınırlıdır. Omur merkezleri daha dik bir eğriyi desteklediğinde en çok 0,6° ek destek uygulanır. Bu ikinci tahminin ağırlığı 22°'ye kadar %80, 22–27° arasında kademeli olarak sıfıra iner. Sonuç her zaman çizilen dört noktadan hesaplanır. Referans açılar uygulamaya verilmez.

- İlk öneri ile değerlendirmeye katılan ham açılardan bazıları 25° veya altında, bazıları 25° üstündeyse uyarı gösterilir. Bu eşik kullanıcı önceliğidir. Uyarı olmaması doğruluk garantisi vermez. Öneriye ait uyarı düzenleyiciye, kayıtlı projeye ve rapora aktarılır. Birden fazla uyarı varsa kayıtta önce eksen, sonra yüksek açı, sonra 25° sınırı önceliklidir.
- Altı kadrajda sonuç kararsızsa sırayla birer kadraj dışarıda bırakılır. İki uç en az beş kadrajda birlikte görülmeli, geçerli alt gruplar aynı uçları seçmeli ve sonuçları en çok 3° ayrılmalıdır. Seçilen grupta aralık en fazla 10° olabilir. İki tarafa dağılan uç değerler ve 20°'den büyük ham tutarsızlıklar reddedilir. Panelde tek kadrajın çıkarıldığı belirtilir.
- Omur dizisinde boşluk varsa geniş kadrajların her ikisinde de o aralıkta bir gövde aranır. Altı kadrajın birlikte geometri kontrollerinden geçmesi ve en az dört farklı beşli grubun bu sonucun 3° yakınında kalması gerekir. İlk ölçüm reddedildiyse geçerli beşli grupların aynı uçları seçmesi de gerekir. Boşluk giderilemezse ilk değerlendirme korunur.
- En az 60° olan önerilerde, iki uçtaki dört plak kenarının eğimleri ayrıca karşılaştırılır. Her gövdenin iki kenarı aynı yönde düzeltme önermeli, aralarında 5°'den az yön farkı olmalı ve komşu bölge de düzeltmeyi desteklemelidir. Bir uçtaki doğrudan kanıt zayıfsa diğer kenardan da yararlanılabilir. Bu aşamada çizgiler en fazla 5,85° döndürülür. Eksen uyarısı silinmez.

### Ayrı tutulan 305 sentetik grafi

[Spinal-AI2024 alt grup 5](https://github.com/Ernestchenchen/Spinal-AI2024/blob/main/README.md) içinden geliştirme grubuyla kesişmeyen görüntüler ayrıldı. Aşağıdaki grupları dosyadaki en büyük referans açı belirler. Önceki ve yeni sürümlerin ortalama mutlak hataları (MAE) yalnızca açı çıkan grafiler üzerinden hesaplandı. Ortak sütunu aynı dosyaları karşılaştırır. Açı çıkmayanlar başarı sayılmaz. [Dosya listesi ve önceki sürüm](cobb-before-precision.jsonl).

| Referans | Sonuç sayısı | MAE | Ortak grafilerde MAE | En fazla 2° hata | En fazla 5° hata | En büyük hata |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ≤25° | 185 → 189 / 200 | 1,73° → 1,68° | 1,729° → 1,705° | 121 → 128 | 179 → 183 | 5,90° → 5,76° |
| >25° ve <40° | 54 → 56 / 60 | 1,88° → 1,97° | 1,882° → 1,934° | 29 → 29 | 53 → 55 | 5,07° → 5,07° |
| ≥40° | 28 → 28 / 45 | 2,87° → 2,87° | 2,874° → 2,874° | 12 → 12 | 24 → 24 | 10,64° → 10,64° |
| Toplam | 267 → 273 / 305 | 1,88° → 1,86° | 1,880° → 1,874° | 162 → 169 | 256 → 262 | 10,64° → 10,64° |

25° ve altında ortak 185 ölçümde 2° içinde kalanlar 121'den 124'e yükseldi. 5° içinde kalanların sayısı 179 olarak kaldı. 189 sonucun 10'u 25° sınırını yukarı, diğer iki gruptaki 84 sonucun 6'sı aşağı geçti. Orta grupta hata arttı. Yüksek açılarda ek başarı gösterilemedi. 017715.jpg için 53,34° referansa karşılık 42,7° bulundu. 60° ve üzerindeki 14 grafiden yalnızca 6'sı ölçülebildi. Örnekler sentetiktir ve grupların oranları önceden seçilmiştir. Gerçek hasta performansı bu verilerden çıkarılamaz.

Chrome'da 305 yüklemenin tamamında sonuç ve ret durumları kayıtlı model çıktılarıyla eşleşti. Harici istek ve API çağrısı gözlenmedi. Sonuçlar incelendikten sonra eklenen 25° uyarısı sayısal ölçümü değiştirmez. Geriye dönük kontrolde 55 öneride bu uyarı çıktı. Referans ile ölçümün eşiğin farklı taraflarında kaldığı 16 örneğin 10'unda uyarı vardı. Altısı uyarısız kaldı.

### Geliştirme karşılaştırması

Önceki gruplardaki 1.588 sentetik dosyanın kayıtlı model çıktıları yeniden işlendi. Yalnız bir omur işaretlenmiş ve üç referansı da sıfır olan dört dosya dahil edildiğinde ölçüm sayısı 1.339 → 1.363, MAE 2,12° → 2,09°, en büyük fark iki sürümde de 36,90° oldu. Bu dört kayıt (016016, 016035, 018690, 019003) hariç tutulduğunda 1.584 dosyada 1.335 → 1.359 sonuç, MAE 2,04° → 2,01° ve en büyük fark 15,73° → 10,45° oldu. 25° ve altındaki 989 dosyada 924 → 939 sonuç, MAE 1,80° → 1,78° elde edildi. 40° ve üzerindeki 386 dosyada 221 → 227 sonuç, MAE 2,83° → 2,74° elde edildi.

018929.jpg için üst ve alt çizgiler yaklaşık −27° ve +38° iken konumca en yakın referanslarda −18° ve +31° bulundu. İki çizginin hataları toplandı. Dört kadrajın 3,8° aralığında kalması bunu ortaya çıkarmadı. 48,97° referansa karşılık 64,7° olan ölçüm 58,4°'ye, hata 15,73°'den 9,43°'ye indi. 018983.jpg için hata 12,11° → 7,41°, 016328.jpg için 10,98° → 2,98° oldu. Bunlar yöntem geliştirilirken incelenen örneklerdir.

## Yöntem seçimi

[SpineAngle](https://github.com/nicoleleee8532/spineangle) projesinin AASCE ile eğitilmiş, en fazla 17 omurun 68 köşesini tahmin eden modeli tarayıcıda çalışabilecek boyutta olduğu için seçildi. [Sunucuda çalışan çok modelli alternatif](https://github.com/Svetoslav47/cobb-angle-api) ayrı bir çıkarım ortamı gerektiriyor. [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/deploy.html) ile ölçüm tarayıcıdaki ayrı bir iş parçacığında yapılır. Model ve WebAssembly dosyaları ilk kullanımda uygulamanın kendi adresinden gelir (yaklaşık 19 MB). Modern tarayıcıda Web Workers, OffscreenCanvas, createImageBitmap ve WebAssembly SIMD gerekir. Yerel ölçüm için görüntü ağ üzerinden aktarılmaz. Proje dosyası açıldığında kaydedilen ölçümler korunur ve model tekrar çalıştırılmaz.

1. Girdi çözünürlüğü, en-boy oranı, kontrast ve keskinlik kontrol edilir. İki kadraj ve yatay yansımaları 256 × 512 piksellik model alanına oran korunarak yerleştirilir. Pikseller 1. ve 99. yüzdeliklerle ölçeklenir.
2. Köşeler özgün görüntü alanına geri taşınır. En az üç çalıştırmada konum ve biçim olarak eşleşen adaylar tutulur. En az 11 aday, yeterli skor ve görüntü kapsamı aranır.
3. Her omurun üst ve alt plak eğimlerinin ortalaması alınır. Omurun kendi eğimine %90, üst ve alt komşularına %5’er ağırlık verilir. Eksik komşunun payı omurun kendisine eklenir. En az üç sıra aralıklı çiftler arasından bu yönleri en çok ayrılan çift seçilir.
4. Model dört kadrajda aynı hatayı tekrarlayabilir. Bu nedenle omur gövdesinin ekseninin, son plaklara dik doğrultudan ne kadar saptığı ayrıca kontrol edilir. Geniş ve eğik gövdeler, iki uçtaki eksen sapmalarının belirgin biçimde ayrışması, ani eğim değişiminin uçtaki olağan dışı bir boşlukla birlikte görülmesi ve görüntü kenarındaki desteksiz uçlar ölçümü durdurabilir.
5. Ortak uçların en az üç çalıştırmada ölçülebilmesi gerekir. Kabul edilen grupta hem Cobb açısında hem üst ve alt son plak yönlerinin her birinde en büyük ve en küçük tahminler arasındaki fark en fazla 12° olabilir. Eşleşme zayıfsa veya sonuçlar kararsızsa uygun genişlikteki görüntüde iki geniş kadraj daha denenir. Altı kadrajda en az dördünün aynı çifti desteklemesi gerekir. Geometri reddinde yalnızca yukarıdaki boşluk kontrolü için tekrar yapılır. 90° ve üzeri ham farklar reddedilir.
6. İlk dört kadraj bir çift üzerinde uzlaştığında, görüntü yeterince genişse iki geniş kadraj da eğimleri kontrol etmek için kullanılır. Her ek kadrajda her iki uç da eşleşmeli ve her iki son plak da ortak çizgiden en fazla 6° sapmalıdır. Bu ek tahminler ilk dört kadrajın seçtiği omurları veya köşe sınırlarını değiştiremez.
7. Komşu omurlardan hangisinin en eğik olduğu kadrajla değişebilir. Her kadrajda seçilen uçların iki sıra yakınında, en az üç sıra aralığını ve eğrinin yönünü koruyarak en büyük yön farkı aranır. Eksik gözlemin yerini ortak omur tahmini alır. Her uç için hedef eğim, ortak yönün %15'i, kadrajlardaki bu uç eğimlerinin ortalamasının %65'i ve omur merkezlerinden hesaplanan yerel yönün %20'siyle bulunur. Son bileşen ortak yöne göre ±4° ile sınırlıdır.
8. Uç gövdelerin eğim farkı 50°'yi ve eksen sapmalarının farkı 8°'yi aşıyorsa yeni düzeltme uygulanmaz. Geometri kontrolünden geçen bu örneklerde önceki yöntem kullanılır, panel ve görüntü üzerinde uyarı çıkar. Otomatik seçimdeki uyarı, omur değiştirildiğinde de kontrol hatırlatması olarak kalır. Uyarı çıkmayan grafilerde de büyük hatalar olabilir.
9. Kadrajların birleştirilmesi sırasında her plakta hedefe doğru düzeltme en fazla 2° olabilir. Çizgi orta noktası ve yatay genişliği sabit kalır. Bu aşamada yön ve uçların düşey konumu o plak için gözlenen aralığı geçemez. Sonraki görüntü kontrolü bu aralığın dışına çıkabilir. Ekrandaki, düzenleyicideki ve rapordaki açı aynı dört noktadan manuel araçtaki fonksiyonla hesaplanır.
10. Ekrandaki fark aynı uç çiftinin seçiminde kullanılan kadrajların ham Cobb tahminlerindeki aralıktır. Yalnız eğim kontrolü için kullanılan ek kadrajlar bu değere dahil edilmez. Bu değer klinik hata sınırı veya güven aralığı olarak yorumlanamaz. Kullanıcı uçları değiştirdiğinde gizlenir. Tüm eşikler deneysel yazılım ayarlarıdır. Özellikle belirgin eğriliklerde bazı doğru ölçümler de elenebilir.

## Sürüm ve lisanslar

- [SpineAngle model dosyası](https://github.com/nicoleleee8532/spineangle/blob/469a642e9e86903b535466c9adf29c5eb36f470f/web/model/spine-landmarks.onnx) uygulamada `public/models/spine-469a642.onnx` adıyla yer alır. [MIT bildirimi](../public/models/LICENSE-SpineAngle.txt). Kaynak proje AASCE verilerinin araştırma amaçlı kullanıldığını belirtir.
- SHA-256 `c75cb2cd575805b5a5f35dce02533b0f5f3f302d52d343c3caa6e949412a699b`
- ONNX Runtime Web 1.24.3 için [MIT bildirimi](../public/models/LICENSE-ONNXRuntime.txt).

## Hatanın incelenmesi

[Uç omur seçimi ve çizim hatalarını inceleyen araştırmada](https://pmc.ncbi.nlm.nih.gov/articles/PMC11313236/) omur seçimi ile açı hatası arasında doğrudan korelasyon bulunmamış. Bu nedenle adayların sırasını, plak eğimlerini ve açı hesabını ayrı ayrı kontrol ettik.

[Spinal-AI2024](https://github.com/Ernestchenchen/Spinal-AI2024/blob/main/README.md) veri kümesinin beşinci alt grubundaki görüntüler CurvNet ile üretilmiştir. 016111.jpg için önceki ölçüm 67,8°, dosyadaki en büyük referans açı 48,09° idi. Eski üst çizginin eğimi −38,6° iken konumca en yakın işaretli omurun üst plağı yaklaşık −18°, bir sonraki omurunki −22° idi. Alt çizgi +29,2°, yakındaki referans alt plak yaklaşık +26° idi. Aynı omurlarda farklı kadrajların 10° aralığında kalması hatayı elemedi. Yeni sürüm bu görüntüde gövde ve çizgi uyumsuzluğu nedeniyle açı vermiyor. Görüntüye özel kural veya referans açıyla düzeltme yoktur.

## Yüksek açılarda görüntü kontrolü ve sonuçları

[Surgimap Coronal Wizard](https://www.surgimap.com/faq/surgimap-desktop-software-coronal-alignment-wizard/) eğrilerin üst ve alt sınırlarını gösterir. [IB Lab SQUIRREL çalışması](https://pmc.ncbi.nlm.nih.gov/articles/PMC11278017/) yanlış yerleştirilen bir alt son plak çizgisinin büyük bir hataya yol açabildiğini örnekler. CobbAI iki son plağın büyütülmüş görüntüsünü ve yataya göre eğimini yan yana gösterir. Çizgiler gizlenebilir, omur çifti değiştirilebilir ve manuel düzenleyicide çizgiler orta noktaları etrafında döndürülebilir. Otomatik uyarılar elle düzenleme sonrasında da ilk öneriye ait bir uyarı olarak saklanır.

- Seçilen eğri içinde iki komşu gövdenin yönleri 30°'den fazla ayrılıyorsa ve aralarında ortalama genişliklerinin iki katından fazla boşluk varsa açı verilmez. Uç gövde eğim farkı 50°'yi geçtiğinde bu boşluk sınırı 1,3 genişliğe iner. Eğim farkı en az 70°, eksen sapmalarının farkı 8°'den ve kadraj aralığı 5°'den büyükse de elle ölçüm istenir.
- Ön ölçüm en az 60° ise yerel çalıştırıcı, modelin küçültülmüş girdisinden önceki görüntüde iki uç ve birer komşusunu tarar. Her plak çevresinde ±16° aralığında 33 yön ve 31 konum denenir. Olası disk aralığının iki yanındaki parlaklık farkı, çizginin her iki yarısında da aranır. Çok kısa, zayıf veya aramanın sınırına yakın çizgiler kullanılmaz.
- İki uçtaki bölgesel yön değişimleri birbirini desteklemiyorsa düzeltme yapılmaz. Seçilen iki plağın da çevresinde güçlü destek varsa çizgiler en fazla 5,85° döndürülür. Daha zayıf bölgesel destekte üst sınır 1,5°'dir ve eksen uyarısı bu ikinci seçeneği durdurur. Çizginin orta noktası ve uzunluğu korunur. Görüntü dışına taşma, plak sırasının bozulması, aşırı şekil bozulması veya 90° ve üzeri ham açı durumunda değişiklik uygulanmaz. Bu deneysel eşikler klinik karar ölçütü değildir.
- 017073.jpg için ilk üst ve alt çizgi eğimleri −43,4° ve +29,2° idi. Merkezleri en yakın referans işaretlerinde yaklaşık −34° ve +21° bulundu. Uçların aynı anatomik seviyeler olduğu doğrulanamaz. İki çizgideki sapmalar birbirine eklendi. Görüntü kontrolünden sonra eğimler −38,9° ve +23,3°, ölçüm 62,2° oldu. Yayımlanan en büyük açı 59,83° olduğundan mutlak fark 12,77°'den 2,37°'ye indi. Bu dosya geliştirme örneğidir. 018561.jpg dosyasındaki 15,88° sapmada yeni yöntem açı vermiyor.

### Önceki sürümde sabit ayarlarla kontrol

[Spinal-AI2024](https://github.com/Ernestchenchen/Spinal-AI2024/blob/main/README.md) beşinci alt grubunda daha önce işlenmemiş ve numarası 019901'den küçük grafiler arasından en yüksek referansı en az 40° olan 120 grafi rastgele seçildi. Diğer grup 019901–020000 arasındaki 100 ardışık grafidir. Bu iki grup eşik seçiminde kullanılmadı. Aynı sentetik kaynaktan geldikleri için bağımsız klinik doğrulama sayılmazlar. [Önceki sürüm ölçümleri ve görüntü listesi](cobb-before-plate-review.jsonl) önce yüksek açı grubu, sonra ardışık grup sırasındadır.

| Grup | Sonuç sayısı | Ortalama mutlak fark | Ortak grafilerde ortalama mutlak fark | En büyük mutlak fark | En çok 5° fark, ortak grafiler |
| --- | ---: | ---: | ---: | ---: | ---: |
| Referans ≥40°, 120 grafi | 74 → 66 | 3,70° → 3,37° | 3,48° → 3,37° | 16,67° → 15,73° | 50 → 51 / 66 |
| Bunların içinde ≥60°, 43 grafi | 21 → 14 | 4,01° → 3,66° | 4,08° → 3,66° | 9,32° → 8,80° | 8 → 9 / 14 |
| Ardışık 100 grafi | 94 → 93 | 2,00° → 1,97° | 1,97° → 1,97° | 6,76° → 6,76° | 88 → 88 / 93 |

İlk grupta ortak 66 sonucun ikisi değişti. 018983.jpg için fark 13,91°'den 12,11°'ye, 019813.jpg için 9,32°'den 3,42°'ye indi. 018929.jpg için 15,73° sapma devam etti. Önceki sürümde 120 grafiden 55'i, bu sürümde 51'i 5° içinde ölçüldü. Açı verilmeyen grafilerin artması nedeniyle tüm grup için başarı oranı artmadı. Ardışık grupta ortak sonuçlar değişmedi. Chrome'da 220 grafi tek tek yüklendi, 159 açı ve 61 sonuçsuz durum hesaplamayla eşleşti. Harici istek veya API çağrısı gözlenmedi.

### Geliştirme aşaması

Önceki 1.148 grafi ile ek 120 yüksek açılı ve 100 ardışık grafi geliştirmede kullanıldı. İlk denemede düzeltme daha düşük açılarda da uygulanıyordu. Ek 120 grafide ortalama fark 3,57°'den 3,69°'ye yükseldi. Bu nedenle düzeltme kapsamı daraltıldı ve geometri kontrolleri sıkılaştırıldı. Aynı 120 grafide son ayarla sonuç sayısı 80'den 73'e, ortak grafilerde ortalama fark 2,69°'den 2,55°'ye indi. Bu veriler son kontrol tablosuna katılmadı.

## Önceki sürümün kadraj karşılaştırması

Her grafi için yayımlanan üç açının en büyüğü referans alındı. Önceki yöntem ve güncel yöntem aynı modelin aynı kadraj tahminlerinde karşılaştırıldı. Sonuç çıkmayan grafiler ortalamaya girmedi. Her iki yöntem de aynı grafilerde sonuç verdi. Bu test tek tek omurların doğru adlandırıldığını veya klinik doğruluğu göstermez.

### Önceki ayarlarda kullanılmayan 150 grafi

Spinal-AI2024 beşinci alt grubunun 017001–017150 aralığı, yöntem ve eşikler sabitlendikten sonra değerlendirildi. [Önceki ölçümler](cobb-before-consensus.jsonl) tekrar karşılaştırma için saklandı. Üretim derlemesinde Chrome üzerinden 150 grafi yeniden yüklendi. Ekrandaki 137 açı ve 13 sonuçsuz durum hesaplamayla eşleşti. Dokuz grafide geometri kontrolü, dört grafide kadrajlar arası tutarsızlık nedeniyle açı gösterilmedi. Harici istek veya API çağrısı gözlenmedi.

| Ölçüt | Önceki yöntem | Güncel yöntem |
| --- | ---: | ---: |
| Sonuç verilen grafi | 137/150 | 137/150 |
| Ortalama mutlak fark | 2,11° | 1,93° |
| Ortanca mutlak fark | 1,79° | 1,63° |
| Mutlak farkın 95. yüzdeliği | 5,09° | 4,64° |
| Mutlak fark en fazla 5° | 130/137 | 134/137 |
| En büyük mutlak fark | 12,67° | 12,77° |

Mutlak fark 76 grafide azaldı, 53 grafide arttı ve 8 grafide aynı kaldı. Referansı en az 40° olan 9 grafiden 7'si ölçüldü. Bunlarda ortalama mutlak fark 4,31°'den 3,78°'ye indi. Bu küçük grupta iki ölçüm hâlâ 5°'den fazla sapıyor. 017073.jpg dosyasında referans 59,83°, ön ölçüm 72,6° oldu. Kadrajlar arasındaki fark 8,7° idi ve eksen uyarısı çıkmadı. Aynı anatomik hatayı farklı kadrajlar tekrarlayabilir.

### Geliştirme grupları

Önceki çalışmaların 748 grafisi (016001–016048, 016101–016160, 016201–016260, 016501–016620, 017501–017600, 018001–018160, 019001–019200) ile 018501–018750 aralığındaki 250 ek grafi ayarlarda kullanıldı. Her grupta hem tüm kayıtlar hem de tek omur işaretli, üç açısı da sıfır olan kayıtlar ayrıldığındaki sonuçlar gösterilmiştir. Bu dört dosya 016016, 016035, 019003 ve 018690'dır.

| Grup | Ortak sonuç | Ortalama mutlak fark | En büyük mutlak fark | Mutlak fark en fazla 5° |
| --- | ---: | ---: | ---: | ---: |
| İlk grup, tümü | 664/748 | 2,21° → 2,08° | 35,80° → 36,90° | 624 → 633 |
| İlk grup, tek işaretliler hariç | 661/745 | 2,09° → 1,96° | 8,19° → 7,71° | 624 → 633 |
| Ek grup, tümü | 224/250 | 2,22° → 2,07° | 26,40° → 26,80° | 206 → 210 |
| Ek grup, tek işaretli hariç | 223/249 | 2,11° → 1,96° | 15,88° → 15,88° | 206 → 210 |

018561.jpg için deneme sürümünde fark 15,88°'den 17,68°'ye yükseldi. Eksen kontrolü eklendikten sonra bu grafide fark yine 15,88° oldu ve elle kontrol uyarısı çıktı. Bu nedenle 250 grafi bağımsız test sayılmadı.

## Önceki sürümün geçmiş karşılaştırmaları

Karşılaştırma hedefi, her görüntü için yayımlanan üç açının en büyüğüdür. Bu ölçüt aynı anatomik uçların seçildiğini doğrulamaz. Sonuç verilmeyen örnekler hata ortalamasına girmez. Aşağıdaki tabloda aynı görüntü grubunda önceki sürüm ve yeni sürüm karşılaştırılmıştır.

| Geliştirme grubu | Açı verilen grafi | Ortalama mutlak fark | En büyük fark | Farkı en çok 5° olanlar |
| --- | ---: | ---: | ---: | ---: |
| 016101–016160 | 55 → 53 / 60 | 2,65° → 2,01° | 19,71° → 7,90° | 49 → 50 |
| 016501–016620 | 113 → 108 / 120 | 2,68° → 1,91° | 27,57° → 8,11° | 102 → 105 |
| 018001–018160 | 147 → 141 / 160 | 2,45° → 2,16° | 17,89° → 6,49° | 134 → 133 |

İlk grupta iki sürümün de sonuç verdiği 52 örneğin ortalama mutlak farkı 2,16° → 2,03° oldu. Üç eski sonuç elendi, bir yeni sonuç elde edildi. Bu üç grup ve 016001–016048, 016201–016260 aralıkları geliştirme sırasında incelendi. 016016 ve 016035 için yalnız bir omur işaretlenmiş ve üç referans da sıfır girilmiş. Bu nedenle sıfır referansları doğru bir ölçüm olarak yorumlamak sakıncalıdır.

### 200 görüntülük ek inceleme

019001–019200 aralığındaki 019003.jpg dosyasında yalnız bir omur işaretlenmiş ve üç açı da 0° kaydedilmiş. Önceki sürüm bu görüntüde 34,5°, yeni sürüm 35,8° verdi. Gerçek açı bu tek işaretle doğrulanamaz. Ham referansla 200 görüntüde ortalama mutlak fark 2,71° → 2,30°, en büyük fark 34,50° → 35,80° oldu. Bu eksik etiketli kayıt ayrı tutulduğunda 199 görüntüde sonuç sayısı 184 → 180, ortalama mutlak fark 2,54° → 2,11°, en büyük fark 25,96° → 8,19° oldu.

Bu grupta 019184.jpg için omur zincirinin ortasında hem geniş bir boşluk hem de 60° üzerinde yön değişimi görüldü. Model birkaç seviyeyi atladığında kararlı uç çizgileri de yanlış sonuç verebiliyor. Bu incelemeden sonra seçilen eğri içinde komşu adaylar iki gövde genişliğinden daha uzak ve yön farkı 30° üzerinde ise ölçümü durduran bir kontrol eklendi. Bu yüzden 200 görüntü de geliştirme grubudur.

### Önceki sürüm için ayrılan 100 görüntü

017501–017600 aralığındaki 100 ardışık görüntü o tarihteki ayarlarda kullanılmadı. Güncel sürüm için geliştirme grubuna alındı. Aşağıdaki tablo iki eski sürümün Chrome'da karşılaştırmasını gösterir.

| Gözlem | Önceki | Yeni |
| --- | ---: | ---: |
| Ölçüm üretildi | 94/100 | 85/100 |
| Ortalama mutlak fark | 3,23° | 2,24° |
| En büyük mutlak fark | 35,55° | 6,13° |
| Mutlak fark en fazla 5° | 82/94 | 78/85 |
| İki sürümün de ölçtüğü 84 örnekte ortalama mutlak fark | 2,16° | 2,21° |
| Ortak 84 örnekte mutlak fark en fazla 5° | 77 | 77 |

İyileşmenin büyük kısmı yüksek hatalı bazı tahminlerin gösterilmemesinden kaynaklandı. Ortak grupta ortalama fark 0,05° arttı. Referans açısı en az 50° olan 12 görüntünün eski sürümde 10'unda, yeni sürümde yalnız 4'ünde sonuç çıktı. Bu karşılaştırma, özellikle yüksek açılardaki eksik sonuçlar nedeniyle, hasta grafilerindeki doğruluğu göstermez. Yanlış veya eksik işaret olasılığı devam eder. Hekim uçları ve çizgileri ayrıca kontrol etmelidir.

## Tekrarlama

Yeniden çalıştırmak için Chrome kurulu bir sistemde `npm run build` ve ardından `npx vite preview --host 127.0.0.1 --port 5175 --strictPort` çalıştırın. İkinci terminalde kendi yerel veri yollarınızı kullanın.

```sh
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset2" "Cobb_spinal-AI2024-train_gt.txt" list 90 docs/cobb-before-directional.jsonl
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset2" "Cobb_spinal-AI2024-train_gt.txt" list 30 docs/cobb-before-directional.jsonl 90
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset2" "Cobb_spinal-AI2024-train_gt.txt" list 110 docs/cobb-before-directional.jsonl 120
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset2" "Cobb_spinal-AI2024-train_gt.txt" list 45 docs/cobb-before-directional.jsonl 185
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset5" "Cobb_spinal-AI2024-test_gt.txt" list 200 docs/cobb-before-precision.jsonl
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset5" "Cobb_spinal-AI2024-test_gt.txt" list 60 docs/cobb-before-precision.jsonl 200
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset5" "Cobb_spinal-AI2024-test_gt.txt" list 45 docs/cobb-before-precision.jsonl 260
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset5" "Cobb_spinal-AI2024-test_gt.txt" list 120 docs/cobb-before-plate-review.jsonl
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset5" "Cobb_spinal-AI2024-test_gt.txt" 19901 100 docs/cobb-before-plate-review.jsonl
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset5" "Cobb_spinal-AI2024-test_gt.txt" 17001 150 docs/cobb-before-consensus.jsonl
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset5" "Cobb_spinal-AI2024-test_gt.txt" 16101 60
node scripts/check-local-cobb.mjs "Spinal-AI2024-subset5" "Cobb_spinal-AI2024-test_gt.txt" 17501 100 docs/cobb-baseline.jsonl
```

Beşinci argüman olarak önceki sürümden kaydettiğiniz satır bazlı JSON çıktısının yolunu verirseniz iki sürümün de ölçtüğü ortak örneklerin istatistiklerini ayrıca alabilirsiniz. Aynı görüntü adı ve referans açısı aranır.

Betik yalnızca yerel önizleme sunucusuna GET isteklerine izin verir. İlk sonuçta omur seçimini değiştirme, geri alma, düzenleyiciye aktarım ve rapor kaynağı da denetlenir. Test görüntüleri uygulamaya dahil edilmez.
