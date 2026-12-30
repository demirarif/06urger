# -*- coding: utf-8 -*-
"""06urger sunucusu. Yalnızca Python standart kütüphanesi (3.11+).

Kullanım: python server.py [--port 8606] [--host 127.0.0.1] [--data ./data]

Kod sunucu/ klasöründedir; hangi işin hangi dosyada olduğu sunucu/__init__.py içinde yazar. Burası yalnızca kapıdır:
sunucuyu başlatır, dışarıdan kullanılan adları verir (api/index.py, araclar/hesap/kur.py, tests/). Başka bir ad gerekirse
doğrudan sunucu/ içinden alınır; veri klasörünün yolu da orada, ayar.DATA, çünkü veri_klasoru onu değiştirir.
"""
from sunucu.ayar import UZAK
from sunucu.hesap import KOD_KELIME, hash_pw, hesap_ac, yeni_kod
from sunucu.metin import now_iso
from sunucu.uygulama import Handler, main
from sunucu.veritabani import db, veri_klasoru

__all__ = ["Handler", "KOD_KELIME", "UZAK", "db", "hash_pw", "hesap_ac", "main", "now_iso", "veri_klasoru", "yeni_kod"]

if __name__ == "__main__":
    main()
