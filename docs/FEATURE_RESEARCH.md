# Özellik araştırması ve uygulama kararları

İnceleme tarihi: 25 Ekim 2026. Aşağıdaki bulgular ürünlerin resmî belgelerinden alınmıştır; ürünler kurulup klinik olarak karşılaştırılmamıştır. CobbAI'de eklenen işlevler bu ürünlerle ölçüm doğruluğu veya tıbbi cihaz eşdeğerliği iddiası oluşturmaz.

| Kaynak | Belgede görülen özellik | CobbAI'de uygulanan geliştirme |
| --- | --- | --- |
| [RadiAnt — Cobb angle](https://www.radiantviewer.com/dicom-viewer-manual/cobb_angle.html) | Ölçüm uçlarını sürükleyerek düzeltme, çizimi iptal etme | Manuel noktaları fare/dokunma ile taşıma, canlı açı hesabı, Escape, koordinat alanları ve ok tuşları |
| [PeekMed — Undo, Redo and Delete](https://help.peekmed.com/undo-redo-and-delete) | Son işlemi geri alma ve yeniden uygulama | Nokta ekleme, taşıma, hassas düzenleme ve sıfırlama için 50 adımlı geri al/ileri al |
| [PeekMed — Report](https://help.peekmed.com/report) | Ölçümler ve ekran görüntülerini rapora dahil etme; kaydetme ile raporun ayrılması | Mevcut AI raporu korundu; manuel ölçüm için çizgileri içeren PNG ve rapordan ayrı ölçüm arşivi eklendi |
| [Surgimap — Overview](https://www.surgimap.com/overview/) | Görüntü/ölçüm iş akışı, kayıtlar ve dışa aktarma | Hasta kodu, çekim tarihi, ölçüm kaynağı ve inceleme notuyla yerel kayıt; CSV ve doğrulanan JSON yedeği |
| [RadiAnt — ürün açıklaması](https://www.radiantviewer.com/) | Farklı seri/incelemeleri karşılaştırma | Aynı hasta, görünüm, taraf ve ölçüm etiketi için tarih bazlı sayısal karşılaştırma; mevcut ayrı görüntü karşılaştırma paneli korundu |

## Seçilen kapsam

13 Aralık 2026 tarihinde [Weasis görüntüleyicisindeki çizim katmanlarını](https://weasis.org/en/tutorials/dicom-2d-viewer/) inceledim. CobbAI manuel aracında etkin ölçümü, tüm tamamlanmış ölçümlerle birlikte etkin çizimi veya yalnız görüntüyü seçebilirsiniz. Kesikli sarı çizgiler diğer tamamlanmış ölçümleri gösterir. Bu seçim yalnızca ekrandaki görünümü etkiler. Ölçümlü PNG ve rapor tüm tamamlanmış ölçümleri içerir.

28 Ekim 2026 ek incelemesinde aşağıdaki özellikler de uygulandı:

| Kaynak | Belgede görülen özellik | CobbAI'de uygulanan geliştirme |
| --- | --- | --- |
| [PeekMed — File](https://help.peekmed.com/file) | Görüntü ve ölçümleri içeren planı diske kaydetme, geri açma, geçersiz veriyi bildirme ve açık planı değiştirme uyarısı | Görüntü, adlandırılmış çizimler, hasta kodu/tarih, not ve görüntü ayarlarını içeren sürümlü yerel proje; tam doğrulamadan sonra açma ve açık çalışmayı değiştirmeden önce onay |
| [PeekMed — Magnifier and Snapshot](https://help.peekmed.com/magnifier-and-snapshot) | İmleç çevresinde canlı 2× büyüteç ve rapora ekran görüntüsü ekleme | Manuel ölçüm alanında 2× büyüteç; tamamlanmış ölçümler ve açıklamalı görüntüyü içeren ayrı manuel PDF/yazdırma raporu |
| [RadiAnt — Exporting images](https://www.radiantviewer.com/dicom-viewer-manual/export_images.html) | Ölçüm açıklamalarını da içeren görüntü dışa aktarımı | Aynı grafide altı adlandırılmış Cobb ölçümünü içeren PNG; görüntü ayarları ve negatif görünüm çıktıya uygulanır |

Çoklu Cobb, tek grafideki ayrı eğriliklerin adlandırılıp seçilerek düzenlenmesini sağlar; cerrahi sınıflandırma/simülasyon yapmaz. Manuel rapor, AI raporundan ayrı bir başlık ve yöntem açıklaması taşır. Gerçek 0° sonucu korunur; eksik/çakışan çizimler rapora alınmaz. Proje dosyası görüntü içerir; arşiv JSON yedeği ise görüntü içermez. Proje açma görüntüyü otomatik olarak analize göndermez. Dışa aktarılan proje ve görüntüler, kaynağın üzerinde bulunan kimlik yazılarını kaldırmaz.

Manuel çalışma alanında ekrana sığdırma, fare tekerleğiyle yakınlaştırma, dokunmatik kaydırma/yakınlaştırma, klavyeyle tam ekran kullanımı ve ölçümlü PNG dışa aktarma eklendi. Dört nokta tamamlanmadan veya çizgi uçları çakıştığında ölçüm sonucu üretilmez. Sıfırlama geri alınabilir.

Yeni arşiv görüntü veya dosya adı saklamaz. Hasta kodu, tarih, görünüm, ayak için taraf, etiketli ölçümler, ölçüm kaynağı ve kullanıcının yazdığı not saklanır. Kayıt işlemi kullanıcı tarafından başlatılır. Önceki sürümün hasta bazında ayrılmayan kayıtları otomatik olarak hasta kodlarına bağlanmaz.

CSV hücrelerinde formül olarak yorumlanabilecek kullanıcı metni korunarak metne dönüştürülür. Yedek içe aktarma tüm kayıtları doğruladıktan sonra uygulanır; kimlik çakışması, desteklenmeyen sürüm, depolama hatası veya sınır aşımında başarı bildirilmez.

## Bu sürümün sınırları

DICOM, PACS bağlantısı, cerrahi simülasyon, fiziksel uzunluk kalibrasyonu ve çok kullanıcılı sunucu arşivi eklenmedi. Bunlar mevcut JPEG/PNG ve açı ölçüm akışından ayrı uygulama ve doğrulama gerektirir. Mevcut DICOM yardımcı dosyası çalışan DICOM desteği olarak sunulmaz.

Hasta kodları ve notlar yerel tarayıcı deposunda düz metin olarak tutulur; veri gizliliği iddiası şifreleme veya hastane entegrasyonu anlamına gelmez. Hasta kodunu doğru kullanmak, çekim yönünü, tarafı ve aynı vertebra seviyelerinin seçildiğini kontrol etmek kullanıcıya aittir.

Yazılım testleri sentetik görüntülerle davranışı doğrular. Gerçek hasta verisinde klinik ölçüm doğruluğu ve canlı AI servisi ayrıca değerlendirilmelidir.
