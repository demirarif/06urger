# Araçlar

Sitedeki dosyaları üreten kodlar. Günlük kullanımda gerekmez; bir görseli ya da listeyi yeniden üretmek için saklanır.

- `hesap/`: hesapları ve misafir kodlarını açan `kur.py`; şifre unutulunca yeni ilk şifre de verir.
- `logo/`: logo dosyaları (`cikar.py`) ve sekme simgesi (`simge.py`).
- `katman/`: burgerin katman görselleri, `k1.py` … `k8.py` sırasıyla. Yazıldığı geçici klasörün yollarını taşır; yeniden çalıştırmak için yollar düzeltilir.
- `harita/`: OpenStreetMap sorguları (`*.ql`) ve bunları `public/assets/harita.json` dosyasına çeviren `h2.py`.
- `listeler/`: smash ve fiyat performans listeleri. `suz.py` fiyattan söz eden yorumları ayırır, `gorev.md` işaretleme kuralı, `son_etiket.txt` her yorumun işareti, `listeler.json` sonuç, `ozet.md` denetim, `ice_aktar.py` sonucu veritabanına yazar.
