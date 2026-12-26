import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planifier, verifier, cle, plusJours } from '../src/plan.js';
const base = JSON.parse(fs.readFileSync(new URL('../www/fiches.json', import.meta.url)));
const j0 = new Date(2026, 11, 26, 9);

test('le fichier de fiches est valide', () => { verifier(base); });
test('aucune répétition tant que le stock n\'est pas épuisé', () => {
  const p = Object.values(planifier(base, {}, j0, base.fiches.length - 1));
  assert.equal(new Set(p).size, base.fiches.length);
});
test('le thème suit le jour de la semaine', () => {
  const p = planifier(base, {}, j0, 6);
  for (let i = 0; i < 7; i++) {
    const d = plusJours(j0, i), f = base.fiches.find(x => x.id === p[cle(d)]);
    assert.equal(base.themes.find(t => t.id === f.theme).jour, d.getDay());
  }
});
test('après une mise à jour, le passé ne change pas et les nouvelles fiches passent en premier', () => {
  const p = planifier(base, {}, j0, base.fiches.length + 20), plusTard = plusJours(j0, base.fiches.length + 3);
  const nv = { ...base, fiches: [...base.fiches, { ...base.fiches[0], id: 'nouvelle' }] };
  const q = planifier(nv, p, plusTard, 60);
  for (const d in p) if (d <= cle(plusTard)) assert.equal(q[d], p[d]);
  assert.ok(Object.values(q).includes('nouvelle'));
  assert.equal(q[cle(plusJours(plusTard, 1))], 'nouvelle');
});
test('stock épuisé : les fiches tournent en révision', () => {
  const p = planifier(base, {}, j0, 200);
  assert.equal(Object.keys(p).length, 201);
  for (let i = 0; i < 199; i++) assert.notEqual(p[cle(plusJours(j0, i))], p[cle(plusJours(j0, i + 1))]);
});
test('un fichier abîmé est refusé', () => {
  assert.throws(() => verifier({ version: 2, themes: base.themes, fiches: [{ id: 'x' }] }));
  assert.throws(() => verifier({ ...base, fiches: [base.fiches[0], base.fiches[0]] }));
});
