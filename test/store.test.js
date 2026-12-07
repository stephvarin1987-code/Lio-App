// Tests du module store (stockage en mémoire injecté)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../www/js/store.js';

const mem = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); } }; };

test('addEntry puis listEntries renvoie l\'entrée', () => {
  const s = createStore(mem());
  const e = s.addEntry('meal', { ml: 120, ts: '2026-12-07T08:00:00' });
  assert.equal(s.listEntries({}).length, 1);
  assert.equal(s.listEntries({})[0].id, e.id);
});

test('listEntries filtre par jour et par type', () => {
  const s = createStore(mem());
  s.addEntry('meal', { ts: '2026-12-07T08:00:00' });
  s.addEntry('diaper', { ts: '2026-12-07T09:00:00' });
  s.addEntry('meal', { ts: '2026-12-08T08:00:00' });
  assert.equal(s.listEntries({ from: '2026-12-07', to: '2026-12-07' }).length, 2);
  assert.equal(s.listEntries({ type: 'meal' }).length, 2);
});

test('deleteEntry supprime', () => {
  const s = createStore(mem());
  const e = s.addEntry('bath', { ts: '2026-12-07T18:00:00' });
  s.deleteEntry(e.id);
  assert.equal(s.listEntries({}).length, 0);
});

test('importJson invalide lève et ne modifie pas les données', () => {
  const s = createStore(mem());
  s.addEntry('meal', { ts: '2026-12-07T08:00:00' });
  assert.throws(() => s.importJson('pas du json'));
  assert.throws(() => s.importJson('{"entries":"x"}'));
  assert.equal(s.listEntries({}).length, 1);
});

test('export puis import restaure', () => {
  const a = createStore(mem());
  a.addEntry('meal', { ts: '2026-12-07T08:00:00', ml: 90 });
  const b = createStore(mem());
  b.importJson(a.exportJson());
  assert.equal(b.listEntries({})[0].ml, 90);
});

test('settings : valeurs par défaut et mise à jour', () => {
  const s = createStore(mem());
  assert.equal(s.getSettings().bathDays, 3);
  s.setSettings({ bathDays: 2 });
  assert.equal(s.getSettings().bathDays, 2);
});

test('réglages : repas types et médicaments vides par défaut', () => {
  const s = createStore(mem());
  assert.deepEqual(s.getSettings().presets, []);
  assert.deepEqual(s.getSettings().meds, []);
  assert.equal(s.getSettings().drinkGoal, 0);
});

test('réglages : photo vide par défaut, modifiable', () => {
  const s = createStore(mem());
  assert.equal(s.getSettings().photo, '');
  s.setSettings({ photo: 'data:image/jpeg;base64,AAA' });
  assert.equal(s.getSettings().photo, 'data:image/jpeg;base64,AAA');
});

test('updateEntry modifie les champs et garde id et type', () => {
  const s = createStore(mem());
  const e = s.addEntry('meal', { ts: '2026-12-07T08:00:00', ml: 100, food: 'A' });
  s.updateEntry(e.id, { ts: '2026-12-07T08:30:00', ml: 120 });
  const got = s.listEntries({})[0];
  assert.equal(got.id, e.id);
  assert.equal(got.type, 'meal');
  assert.equal(got.ml, 120);
  assert.equal(got.ts, '2026-12-07T08:30:00');
  assert.equal(got.food, undefined);
});

test('updateEntry : id inconnu lève une erreur sans rien modifier', () => {
  const s = createStore(mem());
  s.addEntry('meal', { ts: '2026-12-07T08:00:00', ml: 100 });
  assert.throws(() => s.updateEntry('nope', { ml: 5 }));
  assert.equal(s.listEntries({})[0].ml, 100);
});
