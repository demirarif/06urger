# -*- coding: utf-8 -*-
"""Küçük metin ve sayı yardımcıları, saat, API hatası."""
import json
import re
from datetime import datetime, timedelta, timezone


class ApiError(Exception):
    def __init__(self, status, message, kod=None):
        Exception.__init__(self, message)
        self.status = status
        self.message = message
        self.kod = kod


def now_iso():
    return datetime.now(timezone(timedelta(hours=3))).strftime("%Y-%m-%dT%H:%M:%S")  # sunucu nerede olursa olsun Türkiye saati


TR = str.maketrans({"ç": "c", "Ç": "c", "ğ": "g", "Ğ": "g", "ı": "i", "İ": "i", "I": "i", "ö": "o", "Ö": "o",
                    "ş": "s", "Ş": "s", "ü": "u", "Ü": "u", "é": "e", "É": "e", "â": "a", "Â": "a", "î": "i", "Î": "i", "û": "u", "Û": "u"})


def slugify(name):
    s = name.translate(TR).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:60].strip("-") or "mekan"


def satir(v, uzun):
    """Kullanıcının yazdığı tek satırlık metin."""
    return re.sub(r"\s+", " ", re.sub(r"[\x00-\x1f\x7f]", " ", str(v if v is not None else ""))).strip()[:uzun].strip()


def anahtar(v):
    """Büyük küçük harfe, boşluğa, işarete ve Türkçe karaktere takılmayan karşılaştırma biçimi."""
    return re.sub(r"[^a-z0-9]", "", str(v or "").translate(TR).lower())


def jload(text, default):
    if not text:
        return default
    try:
        return json.loads(text)
    except ValueError:
        return default


def num(v, msg):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        if isinstance(v, str):
            try:
                return float(v.replace(",", "."))
            except ValueError:
                pass
        raise ApiError(400, msg)
    if v != v or v in (float("inf"), float("-inf")):
        raise ApiError(400, msg)
    return float(v)
