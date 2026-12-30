/* Logonun iki kaynağı aynı parçaları mı yazıyor: sayfalarda sablon/marka.html, panelde, misafir sayfasında ve paylaşım
   ekranında Brand.logo(). Stil (.marka) ikisi için ortaktır; biri değişirse öteki de değişmeli: node tests/birim/marka.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { Brand } = require('./yukle')('ortak/brand');

test('sablon/marka.html ile Brand.logo() aynı', () => {
  const sablon = fs
    .readFileSync(path.join(__dirname, '..', '..', 'sablon', 'marka.html'), 'utf8')
    .trim()
    .replace(/\{\{#(\w+)\}\}[\s\S]*?\{\{\/\1\}\}/g, '') // gec ve ayri kapalıyken
    .replace(/\{\{\^(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, '$2');
  const [, ic] = /^<span class="marka"[^>]*>([\s\S]*)<\/span>$/.exec(Brand.logo({ hal: 'cizim' }));
  assert.equal(ic.replace(' aria-hidden="true"', ''), sablon);
});

test('logonun hali ve zemini', () => {
  assert.match(Brand.logo({ hal: 'gercek' }), /06-gercek\.webp/);
  assert.match(Brand.logo({ koyu: true, height: 40 }), /^<span class="marka koyu"[^>]*--l:40px/);
  assert.equal(Brand.hal('gercek'), 'gercek');
  assert.equal(Brand.hal('olmayan'), 'gercek'); // bilinmeyen ad seçimi bozmaz
});
