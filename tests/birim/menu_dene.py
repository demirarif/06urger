# -*- coding: utf-8 -*-
"""Menü linklerinin veritabanına yazılması (sunucu/veritabani.py, db/menuler.json): python tests/birim/menu_dene.py"""
import json
import os
import sqlite3
import sys
import unittest

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from sunucu import veritabani as V  # noqa: E402
from sunucu.ayar import MENULER, SEED  # noqa: E402


def linkler(con):
    return {r["slug"]: r["menu"] for r in con.execute("SELECT slug, menu FROM places") if r["menu"]}


class Menu(unittest.TestCase):
    def setUp(self):
        self.con = sqlite3.connect(":memory:")
        self.con.row_factory = sqlite3.Row
        V.kur(self.con)

    def tearDown(self):
        self.con.close()

    def test_dosya(self):
        with open(SEED, encoding="utf-8") as f:
            mekanlar = {p["slug"] for p in json.load(f)["places"]}
        self.assertEqual(set(MENULER) - mekanlar, set())
        self.assertEqual([x for x in MENULER.values() if not x.startswith("https://") or x != x.strip()], [])
        self.assertEqual(len(set(MENULER.values())), len(MENULER))

    def test_yeni_veritabani(self):
        self.assertEqual(linkler(self.con), MENULER)

    def test_sutunu_olmayan_veritabani(self):
        """Canlı veritabanı böyleydi: sütun eklenirken linkler yazılır, mekanların tarihi değişmez."""
        self.con.execute("ALTER TABLE places DROP COLUMN menu")
        once = [tuple(r) for r in self.con.execute("SELECT * FROM places ORDER BY id")]
        V.kur(self.con)
        self.assertEqual(linkler(self.con), MENULER)
        self.con.execute("ALTER TABLE places DROP COLUMN menu")
        self.assertEqual([tuple(r) for r in self.con.execute("SELECT * FROM places ORDER BY id")], once)

    def test_panelde_degisen_link_geri_gelmez(self):
        self.con.execute("UPDATE places SET menu='' WHERE slug='sofa'")
        self.con.execute("UPDATE places SET menu='https://ornek.com/' WHERE slug='bromo'")
        V.kur(self.con)
        self.assertEqual(linkler(self.con), {k: "https://ornek.com/" if k == "bromo" else v for k, v in MENULER.items() if k != "sofa"})


if __name__ == "__main__":
    unittest.main()
