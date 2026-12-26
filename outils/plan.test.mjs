import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { planifier, verifier, cle, plusJours, apprendre, noter, aReviser, prochaineRevision, suivante } from '../src/plan.js';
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

test('révision : une fiche lue revient dans 3 jours, puis de plus en plus tard', () => {
  let r = apprendre({}, 'a', j0);
  assert.equal(r.a.d, cle(plusJours(j0, 3)));
  assert.deepEqual(aReviser(r, ['a'], plusJours(j0, 2)), []);
  assert.deepEqual(aReviser(r, ['a'], plusJours(j0, 3)), ['a']);
  const ecarts = [];
  let jour = plusJours(j0, 3);
  for (let i = 0; i < 6; i++) { r = noter(r, 'a', true, jour); const suiv = new Date(r.a.d + 'T12:00'); ecarts.push(Math.round((suiv - jour) / 864e5)); jour = suiv; }
  assert.deepEqual(ecarts, [7, 14, 30, 60, 60, 60]);
});
test('révision : « À revoir » ramène la fiche le lendemain et repart du début', () => {
  let r = noter(apprendre({}, 'a', j0), 'a', true, plusJours(j0, 3));
  r = noter(r, 'a', false, plusJours(j0, 10));
  assert.deepEqual(r.a, { p: 0, d: cle(plusJours(j0, 11)) });
  r = noter(r, 'a', true, plusJours(j0, 11));
  assert.equal(r.a.d, cle(plusJours(j0, 18)));
});
test('révision : relire une fiche déjà suivie ne change pas sa date, les fiches disparues sont ignorées', () => {
  const r = { a: { p: 2, d: cle(plusJours(j0, 5)) }, b: { p: 0, d: cle(j0) }, x: { p: 0, d: cle(j0) } };
  assert.equal(apprendre(r, 'a', j0), r);
  assert.deepEqual(aReviser(r, ['a', 'b'], j0), ['b']);
  assert.deepEqual(prochaineRevision(r, ['a', 'b'], j0), { d: cle(plusJours(j0, 5)), n: 1 });
});
test('fiche suivante : la prochaine non lue de la liste, en reprenant au début', () => {
  assert.equal(suivante(['a', 'b', 'c', 'd'], 'b', ['c']), 'd');
  assert.equal(suivante(['a', 'b', 'c', 'd'], 'c', ['d', 'b']), 'a');
  assert.equal(suivante(['a', 'b'], 'a', ['a', 'b']), 'b');
  assert.equal(suivante(['a'], 'a', ['a']), null);
});
