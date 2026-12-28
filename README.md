# 06urger

Ankara'nın burgercilerini 100 üzerinden puanlayan site: ana sayfa, listeler, harita, puanlama anlatımı, paylaşım görselleri, yönetim paneli ve misafir puan sayfası. Yalnızca Python standart kütüphanesiyle çalışır; kurulum gerekmez (Python 3.11 ve üzeri).

## Başlatma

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
| `/admin` | Yönetim paneli (`http://yonetim.localhost:8606` da açar) |
| `/misafir` | Misafir puan sayfası |

## Hesaplar ve misafirler

| Kim | Nasıl girer | Ne yapar |
|---|---|---|
| Arif (sahip) | kullanıcı adı ve şifre | her şey; misafirlerin adını ve notlarını yalnızca bu hesap görür |
| Uğur (ekip) | kullanıcı adı ve şifre | mekanları düzenler, kendi notunu verir |
| Misafir | kod ve adı | mekanlara not verir, başkasının notunu görmez |

- İlk şifreyle girince panel açılmadan önce yeni şifre istenir. Şifreler veritabanında yalnızca özet olarak durur.
- Dört misafir kodu vardır. Kodları kapatmak, yenilemek ve misafir notlarını görmek için panelde **Misafirler** bölümü.
- Misafirin notu kendiliğinden puana katılmaz; sahip hesabı “Ortalamaya kat” derse katılır. Misafir notunu sonradan değiştirirse yeniden onay bekler.
- Hesapları ilk kez açmak: `python araclar/hesap/kur.py`. Şifre unutulursa: `python araclar/hesap/kur.py --sifre ugur`.

## Bir mekanı ziyaret edince

1. Panelde **Ziyarete başla** ile mekanı seç ya da yeni mekan ekle.
2. Fotoğraf ve videoları sırayla çek ya da galeriden seç.
3. On kritere 0 ile 10 arasında not ver, yediğin hamburgerin adını yaz.
4. Yorumunu yaz ve yayınla. Mekanın AI puanı yerine artık sizin puanınız geçerli olur, AI etiketi kalkar, liste yeniden sıralanır.

İki kişi not verdiyse puan, notların ortalamasıdır. Boş bırakılan kriter o kişinin hesabına katılmaz.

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
- **En iyi fiyat performans:** fiyattan söz eden Google yorumlarının yüzde kaçı memnun. En az 10 yorum gerekir. 100 puanı etkilemez. Nasıl çıkarıldığı: `araclar/listeler/ozet.md`.
- Diğerleri: ilgili kriterin puanı ya da Google'daki yorum sayısı.

## Paylaşım görselleri

Panelde **Paylaş**: liste, mekan ya da tek hamburger seç; hikaye, gönderi, kare ya da yatay biçimde indir. Telefonda, site HTTPS ile açıldığında doğrudan Instagram'a gönderilebilir.

## Veriler ve yedek

Her şey `data/` klasöründedir: `data/06urger.db` (tek dosyalık SQLite veritabanı: mekanlar, puanlar, hesaplar, misafir kodları, kimin hangi mekana ne verdiği) ve `data/uploads/` (fotoğraf, video). `yedekle.bat` bu klasörün zip kopyasını `yedekler/` içine alır. `data/` silinirse site Aralık 2026 verisiyle yeniden kurulur; hesaplar, notlar ve yüklenen dosyalar geri gelmez.

## Dosyalar

| Yol | Ne |
|---|---|
| `server.py` | Sunucu: sayfalar, API, yüklemeler |
| `db/seed.json`, `db/tadim.json` | İlk veri; tadım kriterleri ve oranları |
| `public/` | Sayfalar, görseller, yazı tipleri |
| `public/tasarim/` | Tasarım denemeleri ve logo dosyaları |
| `araclar/` | Hesap kurma; logo, burger katmanları, harita ve listeleri üreten kodlar |
| `tests/` | Sahte sunucu, örnek veriler, hesap denetimi |
| `CONTRACT.md` | Teknik sözleşme; kodu değiştirmeden önce okunur |

## İnternete açmak için

- Python çalıştıran ve **kalıcı diski olan** bir barındırma gerekir: veritabanı ve videolar `data/` klasöründe durur. Diski her yayında sıfırlayan ya da sunucusuz çalışan servisler uymaz.
- Sunucu `--host 0.0.0.0` ile çalışır, `--data` kalıcı diski gösterir. İki ortam ayarı verilir:
  - `VEKIL=1`: önünde HTTPS veren bir vekil var (barındırma servislerinin hepsinde var).
  - `ALAN=ornek.com`: panel `https://yonetim.ornek.com`, misafir sayfası `https://yonetim.ornek.com/misafir` olur; sitenin kendi adresinde panel kapanır. Alan adında `ornek.com`, `www` ve `yonetim` kayıtları sunucuyu göstermeli.
- **HTTPS** gerekir: telefon kamerası ve Paylaş düğmesi HTTPS ister. Büyük videolar için yükleme sınırı en az 600 MB olmalı.
- İlk şifreler siteyi açmadan önce değiştirilmeli.
