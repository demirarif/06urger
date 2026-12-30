# Araçlar

## Her değişiklikte

- `kontrol.py`: bütün denetimler tek komutta. Ortak parçalar güncel mi, sayfaların istediği her dosya var mı, betiklerin başındaki `@verir` ve `@gerek` doğru mu, jetonlar, yazı kuralları, depoya girmemesi gerekenler, söz dizimi. `--tam` biçimi, ESLint'i, kural denemelerini, hesap denemesini ve yayın provasını da çalıştırır; `--liste` hepsini sayar.
- `sayfa.py`: `sablon/` içindeki ortak parçaları `public/*.html` sayfalarına yazar ve betikleri gereken sıraya koyar. İşaretlerin anlamı dosyanın başında yazar.
- `goz/`: görünüş karşılaştırması. `goz.js` sayfaların tanımlı hallerini (`haller.js`) Chrome ile açar, resmini, yapısını ve hesaplanmış stillerini kaydeder; iki kayıt arasında neyin değiştiğini öğe öğe yazar, farkı çizer. Kullanım: `node araclar/goz/goz.js`.
- `surumler.json`: Prettier, ESLint ve esbuild sürümleri. `kontrol.py` bunları `npx` ile çağırır, depoya bir şey kurulmaz.
- `yayin/`: `prova.py` son kaydı Vercel'in yaptığı gibi çalıştırır (hiçbir yere göndermez). `gonder.py` göndermeden önceki denetim listesidir, yalnızca `--gonder` ile gönderir. `veri.py` canlı veritabanının yedeğini alır (`indir`); `yukle` canlıdaki her şeyi siler ve bu yüzden ayrıca onay ister; kullanma.

## Gerektikçe

Hesaplar ve sitedeki dosyaları üreten kodlar. Günlük kullanımda gerekmez; bir görseli ya da listeyi yeniden üretmek için saklanır.

- `hesap/`: hesapları ve misafir kodlarını açan `kur.py`; şifre unutulunca yeni ilk şifre de verir.
- Logonun, simgelerin, kategori ikonlarının ve mekan logolarının kaynakları ile kodu bu depoda değil, yayıncının bilgisayarındaki `yedekler/` klasöründe.
- `onizleme/`: bağlantı paylaşılınca çıkan görselin kaynağı (`paylasim.html`).
- `katman/`: burgerin katman görselleri, `k1.py` … `k8.py` sırasıyla. Yazıldığı geçici klasörün yollarını taşır; yeniden çalıştırmak için yollar düzeltilir. Şimdiki burgerin (`burger-katman-3`, `burger-sef-3`) dört betiği ayrıdır ve olduğu gibi çalışır. `resim.py` verilen iki PNG resmini sitenin dosyalarına çevirir. `dugme.py` telefondaki menü düğmesinin küçük burgerini kapalı burgerin resminden yeniden yapar. `acik.py` JavaScript ya da WebGL yokken görünen açık burgeri `ana/katman.js` içindeki tablolardan çizer; o tablolar değişince yeniden çalıştırılır. `detay.py` aynı tablolarla mekan penceresinin katmanlarını (`detay-katman-3`, mavi hali) ve puan çubuklarının dokusunu (`cubuk-3`) keser.
- `harita/`: OpenStreetMap sorguları (`*.ql`) ve bunları `public/assets/harita.json` dosyasına çeviren `h2.py`.
- `listeler/`: smash ve fiyat performans listeleri. `suz.py` fiyattan söz eden yorumları ayırır, `gorev.md` işaretleme kuralı, `son_etiket.txt` her yorumun işareti, `listeler.json` sonuç, `ozet.md` denetim, `ice_aktar.py` sonucu veritabanına yazar.
