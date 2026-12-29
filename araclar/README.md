# Araçlar

Sitedeki dosyaları üreten kodlar. Günlük kullanımda gerekmez; bir görseli ya da listeyi yeniden üretmek için saklanır.

- `hesap/`: hesapları ve misafir kodlarını açan `kur.py`; şifre unutulunca yeni ilk şifre de verir.
- `logo/`: paylaşım görsellerinde kalan eski yazı logosunun dosyaları (`cikar.py`). Ana logo olan dürbün amblemin, simgelerin ve mekan logolarının kaynakları ile kodu bu depoda değil, yayıncının bilgisayarındaki `yedekler/` klasöründe.
- `onizleme/`: bağlantı paylaşılınca çıkan görselin kaynağı (`paylasim.html`).
- `katman/`: burgerin katman görselleri, `k1.py` … `k8.py` sırasıyla. Yazıldığı geçici klasörün yollarını taşır; yeniden çalıştırmak için yollar düzeltilir. `simgeler.py` benchmark sayfasının alttaki kategori çubuğundaki simgeleri aynı katmanlardan üretir (`img/kategori.webp`).
- `harita/`: OpenStreetMap sorguları (`*.ql`) ve bunları `public/assets/harita.json` dosyasına çeviren `h2.py`.
- `listeler/`: smash ve fiyat performans listeleri. `suz.py` fiyattan söz eden yorumları ayırır, `gorev.md` işaretleme kuralı, `son_etiket.txt` her yorumun işareti, `listeler.json` sonuç, `ozet.md` denetim, `ice_aktar.py` sonucu veritabanına yazar.
- `yayin/`: canlı veritabanının yedeğini alan `veri.py` (`indir`). `yukle` canlıdaki her şeyi siler ve bu yüzden ayrıca onay ister; kullanma.
