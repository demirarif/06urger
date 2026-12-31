# 06urger

Ankara'nın burgercilerini 100 üzerinden puanlayan site: ana sayfa, listeler, harita, puanlama anlatımı, paylaşım görselleri, yönetim paneli ve misafirlerin değerlendirme sayfası.

**Canlı:** https://06urger.com

Bilgisayarda Python'un standart kütüphanesiyle çalışır (Python 3.11 ve üzeri). Yalnızca fotoğraf yüklemek için Pillow gerekir: `pip install pillow`.

## Bilgisayarda başlatma

Buradaki kopya denemek içindir. Canlı sitenin verisi ayrıdır: burada verilen puan siteye gitmez, sitede verilen puan buraya gelmez.

- **Bilgisayarda:** `baslat.bat` dosyasına çift tıkla. Site `http://127.0.0.1:8606` adresinde açılır, tarayıcı kendiliğinden gelir. Durdurmak için pencerede `Ctrl+C`.
- **Telefonda (aynı Wi-Fi):** `baslat-telefon.bat` çalıştır, yazdığı `http://192.168.x.x:8606` adresini telefonda aç. Windows Güvenlik Duvarı sorarsa özel ağlar için izin ver. Bağlantı şifresizdir, yalnızca güvendiğin ağda kullan.
- **Elle:** `python server.py`. Seçenekler: `--port 8606`, `--host 127.0.0.1`, `--data ./data`.

| Adres | Ne |
|---|---|
| `/` | Ana sayfa: giriş, burgerin katmanları, ilk 5 |
| `/benchmark` | On liste |
| `/harita` | Mekanların haritası |
| `/nasil-puanliyoruz` | AI neye göre puanladı, biz neye göre puanlayacağız |
| `/m/<mekan>` | Bir mekanın puan dökümü |
| `/admin` | Yönetim paneli (`http://yonetim.localhost:8606` da açar); canlı sitede ayrı bir adrestedir |
| `/misafir` | Misafirin değerlendirme sayfası; canlı sitede panelin adresindedir |

## Hesaplar ve misafirler

| Kim | Nasıl girer | Ne yapar |
|---|---|---|
| Arif (sahip) | kullanıcı adı ve şifre | her şey; misafirlerin adını ve kodlarını yalnızca bu hesap görür |
| Uğur (ekip) | kullanıcı adı ve şifre | mekanları düzenler, kendi notunu verir, misafirlerin değerlendirmesini onaylar |
| Misafir | kod ve adı | mekanı baştan sona değerlendirir: fotoğraf, on kritere not, yorum. Mekanın bilgilerini değiştiremez, başkasınınkini görmez |

- İlk şifreyle girince panel açılmadan önce yeni şifre istenir. Şifreler veritabanında yalnızca özet olarak durur.
- Panelde **Misafirler** bölümü kodları gösterir. Kod eklenir, elle değiştirilir, yenilenir, kapatılır; gönderilmiş değerlendirmesi olmayan kod silinebilir.
- Misafirin gönderdiği değerlendirme iki hesabın da panelinde **Onay** bölümüne düşer, birinin onayı yeter. Onaylayan sitede görünecek fotoğrafları tek tek seçer, yazıyı düzeltir ya da kapatır; isterse yalnızca puanı yayınlar. Onaylanınca notlar ortalamaya girer, seçilenler sitede görünür, mekan “Tattık” olur.
- Kapak fotoğrafı tektir, öteki alanlarda birkaç kişinin fotoğrafı yan yana durabilir. Seçim sonradan mekanın düzenleme ekranından değişir; seçilmeyen fotoğraf silinmez, panelde kalır.
- Yayındaki değerlendirmeyi misafir değiştiremez. “Yayından kaldır” denince yeniden onay bekler; mekanda başka not kalmadıysa AI puanı geri gelir.
- Misafir bir çekim alanına en çok 5 fotoğraf koyar. Gönderilmeyen değerlendirme 14 gün dokunulmazsa dosyalarıyla silinir.
- Hesapları ilk kez açmak: `python araclar/hesap/kur.py`. Şifre unutulursa: `python araclar/hesap/kur.py --sifre ugur` (canlı site için aşağıya bak).

## Bir mekanı ziyaret edince

1. Panelde **Ziyarete başla** ile mekanı seç ya da yeni mekan ekle. Yeni mekan için adı ve Google Haritalar linki gerekir; konum linkten okunur, kaydetmeden önce görünür.
2. Fotoğrafları sırayla çek ya da galeriden seç.
3. On kritere 0 ile 100 arasında tam sayı not ver, yediğin hamburgerin adını yaz. Her notun kaç puan ettiği yanında yazar.
4. Yorumunu yaz, özet ekranında **Kaydet**'e bas (yayında olmayan mekanda **Yayınla** ya da **Taslak olarak kaydet**). Mekanın AI puanı yerine artık sizin puanınız geçerli olur, AI etiketi kalkar, liste yeniden sıralanır.

Kaydedilene kadar hiçbir şey siteye çıkmaz: yüklenen fotoğraf, notlar, yazılar ve logo bekler. Kaydetmeden çıkmak istenirse panel sorar, çıkılırsa o sırada yüklenen fotoğraflar silinir. Tarayıcı kapanırsa yarım kalan ziyaret iki gün içinde aynı cihazda kaldığı yerden açılır.

Birden çok kişi not verdiyse puan, notların ağırlıklı ortalamasıdır; onaylanan misafir değerlendirmeleri de buna girer. Arif'in ve Uğur'un notu bir misafirinkinin bir buçuk katı sayılır, misafirlerin payı toplamda yarıyı geçmez. Boş bırakılan kriter o kişinin hesabına katılmaz.

| Misafir | Arif ve Uğur birlikteyse | Yalnızca biri varsa | İkisi de yoksa |
|---|---|---|---|
| 1 | 37,5 + 37,5 + 25 | 60 + 40 | 100 |
| 2 | 30 + 30 + 20 + 20 | 50 + 25 + 25 | eşit |
| 3 | 25 + 25 + üç kez 16,7 | 50 + üç kez 16,7 | eşit |
| 4 ve üstü | 25 + 25, kalan 50 eşit bölünür | 50, kalan 50 eşit bölünür | eşit |

| Kriter | Puan | | Kriter | Puan |
|---|---|---|---|---|
| Köfte | 25 | | Malzeme tazeliği | 7 |
| Ekmek | 20 | | Mekan ve temizlik | 4 |
| Denge | 15 | | Çalışanların tutumu | 4 |
| Sos | 10 | | Patates ve yanlar | 3 |
| Menü özgünlüğü | 10 | | Fiyat | 2 |

Oranları değiştirmek için `db/tadim.json` dosyasındaki `max` değerlerini düzenle (toplam 100 kalmalı) ve sunucuyu yeniden başlat. Verilmiş notlar yeni oranlarla kendiliğinden hesaplanır.

## Listeler neye göre?

- **En iyi hamburgerci:** toplam puan. Gidilmemiş yerde AI puanı, gidilmiş yerde sizin puanınız.
- **En iyi hamburger:** mekanlarda yediğiniz hamburgerler, tek tek. Köfte, ekmek, denge, sos ve malzeme notlarından hesaplanır; beşi de doluysa listeye girer. Not verildikçe dolar.
- **En iyi smash:** menüsünde smash burger olan mekanlar, toplam puana göre. Mekan sayfasındaki “Smash burger yapıyor” anahtarıyla değişir.
- **En iyi fiyat performans:** fiyattan söz eden Google yorumlarının yüzde kaçı memnun. En az 10 yorum gerekir. 100 puanı etkilemez.
- Diğerleri: ilgili kriterin puanı ya da Google'daki yorum sayısı.

## Logo

Panelde **Ayarlar** bölümünde logonun çizim ya da gerçek görüntülü hali seçilip kaydedilir; site, panel ve misafir sayfası birlikte değişir.

Mekanın kendi logosu, mekanın panel ekranındaki **Logo** bölümünden seçilir (PNG, JPEG ya da WebP), **Kaydet**'e basınca listede, mekanın penceresinde, paylaşım görsellerinde görünür. Onaylı logosu olan mekanda onun yerine geçer; kaldırınca onaylı logo geri gelir.

Mekanın menüsü aynı ekrandaki **Menü linki** alanına yazılır (https:// ile başlar). Yazılınca mekanın penceresinde, Instagram'ın yanında **Menü** düğmesi çıkar; silinince kalkar.

## Paylaşım görselleri

Panelde **Paylaş**: liste, mekan ya da tek hamburger seç; hikaye, gönderi, kare ya da yatay biçimde indir. Logonun türü ve hali her görsel için ayrıca seçilir. Canlı sitede telefondan doğrudan Instagram'a gönderilebilir.

## Bilgisayardaki veriler ve yedek

Her şey `data/` klasöründedir: `data/06urger.db` (tek dosyalık SQLite veritabanı: mekanlar, puanlar, hesaplar, misafir kodları, kimin hangi mekana ne verdiği) ve `data/uploads/` (fotoğraflar). `yedekle.bat` bu klasörün zip kopyasını `yedekler/` içine alır. `data/` silinirse site Aralık 2026 verisiyle yeniden kurulur; hesaplar, notlar ve yüklenen dosyalar geri gelmez.

## Dosyalar

| Yol | Ne |
|---|---|
| `public/` | Sayfalar; `public/assets/` altında her bölümün stilleri ve betikleri kendi klasöründe: `ortak`, `ana`, `liste` (benchmark ve mekan penceresi), `harita`, `yontem`, `paylas`, `panel`, `misafir`. Görseller `img` ve `logo`, yazı tipleri `fonts` |
| `sablon/` | Sayfalarda ortak duran parçalar: başlık, üst çubuk, logo, alt bölüm, mekan penceresi. Değiştirince `python araclar/sayfa.py` bütün sayfalara yazar |
| `server.py`, `sunucu/` | Sunucu: `server.py` başlatır, kod `sunucu/` içinde konu konu durur (liste `sunucu/__init__.py` dosyasının başında) |
| `bulut.py`, `api/index.py`, `vercel.json` | Canlı site: veritabanını ve dosyaları bulutta tutan katman, Vercel ayarları |
| `db/seed.json`, `db/tadim.json`, `db/logolar.json`, `db/menuler.json` | İlk veri; tadım kriterleri ve oranları; onaylı logosu olan mekanlar; mekanların menü linkleri (veritabanına bir kez yazılır, sonra panelde değişir) |
| `araclar/` | Denetim, ortak parçalar, ekran karşılaştırma, yayın; hesap kurma, canlı veriyi indirme; burger katmanlarını ve haritayı üreten kodlar (`araclar/README.md`) |
| `tests/` | Kural denemeleri (`birim/`), hesap, misafir ve bulut denemesi, sahte sunucu, örnek veriler |

## Bir şeyi değiştirince

```
python araclar/sayfa.py            sablon/ değiştiyse: ortak parçaları sayfalara yazar
python araclar/kontrol.py          her değişiklikten sonra: birkaç saniye
python araclar/kontrol.py --tam    göndermeden önce: hepsi (biçim ve betik denetimi için Node gerekir)
```

Sitenin çalışması ve yayınlanması için Node gerekmez, derleme adımı yoktur: `public/` içinde ne varsa tarayıcıya o gider.

## Canlı site (Vercel)

- `main` dalına gönderilen her değişiklik bir iki dakikada kendiliğinden yayına girer. Göndermeden önce `python araclar/yayin/gonder.py` bakılacakları tek tek denetler ve hiçbir şey göndermez; gönderme yalnızca `--gonder` ile olur.
- Sayfalar Vercel'den, `/api/...` istekleri aynı yerdeki Python işlevinden gelir. Veritabanı Neon'da, fotoğraflar Vercel Blob'da durur; yayına almak bunlara dokunmaz. Sitedeki liste Vercel'in sakladığı son kopyadan hemen gelir; panelde kaydedilen değişiklik birkaç saniye içinde sitede görünür.
- **Yedek:** `vercel env run -e production -- python araclar/yayin/veri.py indir` canlı veritabanını `yedekler/canli-<tarih>.db` olarak indirir. Fotoğraflar Vercel Blob'da kalır. Neon'da ayrıca son 100 kayıt ve son 60 günün birer kopyası durur.
- **Şifre unutulursa:** `vercel env run -e production -- python araclar/hesap/kur.py --sifre ugur`
- Bu komutlar için `pip install -r requirements.txt` ve `vercel login` gerekir. Bağlantı bilgileri Vercel'in ortam değişkenlerindedir (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BLOB_READ_WRITE_TOKEN`, `ALAN`); hiçbir dosyaya yazılmaz.
- Yüklenen fotoğraf kendiliğinden WebP olur ve iki boyda saklanır (en çok 2000 ve 1200 piksel), aslı saklanmaz; ikisi birlikte 0,4 MB kadardır. Ücretsiz deponun yeri 1 GB'tır (2.000 fotoğraftan fazlası sığar), bir ayda 1.000 kadar fotoğraf yüklenebilir.
