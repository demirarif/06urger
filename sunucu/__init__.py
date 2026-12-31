# -*- coding: utf-8 -*-
"""06urger sunucusunun parçaları. server.py başlatır; canlı sitede api/index.py aynı Handler sınıfını kullanır.

Nerede ne var (bir dosya yalnızca kendinden yukarıdakileri içeri alır):
  ayar.py         yollar, ortam değişkenleri, sınırlar, db/ içindeki değişmez tablolar (TADIM, LOGOLAR, MENULER), sayfa adresleri
  metin.py        ApiError ve metin, sayı, tarih yardımcıları
  veritabani.py   bağlantı, tablolar, eksik sütunlar, ilk veri, veri klasörü
  hesap.py        şifre özeti, hesap açma, misafir kodları
  puanlama.py     puan ve sıra kuralları; veritabanına dokunmaz
  alanlar.py      gelen alanların denetimi, mekana ve nota yazılması
  konum.py        Google Haritalar linkinden konum
  degerlendirme.py misafirin değerlendirmesi, onayı; sitede hangi fotoğrafın görüneceği
  resim.py        yüklenen fotoğrafı WebP'ye çevirir, küçültür
  medya.py        fotoğraf yükleme, saklama, silme
  listeler.py     açık listenin, panelin ve misafirin okuduğu veriler
  istek.py        istek ve yanıt: JSON, dosya gönderme, çerez, oturum, giriş sınırı
  sayfalar.py     hangi adres hangi sayfayı ya da dosyayı açar
  api_misafir.py  /api/misafir/...
  api_panel.py    /api/admin/... kaynak kaynak
  api.py          bütün /api isteklerinin geçtiği kapılar, açık liste, giriş ve şifre
  uygulama.py     Handler sınıfı ve başlatma

Veriyi Neon'a ve dosyaları Blob'a götüren katman kökteki bulut.py dosyasıdır; veritabani.db() canlıda ondan geçer.
"""
