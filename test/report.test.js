// Tests des rapports jour / semaine
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../www/js/store.js';
import { dayReport, weekReport } from '../www/js/report.js';

const mem = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); } }; };

test('somme des ml sur 3 repas', () => {
  const s = createStore(mem());
  for (const [t, ml] of [['08:00', 100], ['12:00', 150], ['17:00', 200]])
    s.addEntry('meal', { ts: `2026-12-07T${t}:00`, ml });
  const r = dayReport(s, '2026-12-07');
  assert.equal(r.meals, 3);
  assert.equal(r.totalMl, 450);
});

test('jour vide : pas de division par zéro, texte « keine Einträge »', () => {
  const s = createStore(mem());
  const r = dayReport(s, '2026-12-07');
  assert.equal(r.meals, 0);
  assert.match(r.text, /keine Einträge/);
  const w = weekReport(s, '2026-12-07');
  assert.equal(w.avgMl, 0);
});

test('nuit qui passe minuit rattachée au jour du réveil', () => {
  const s = createStore(mem());
  s.addEntry('sleep', { ts: '2026-12-06T21:00:00', end: '2026-12-07T06:30:00', quality: 4 });
  assert.equal(dayReport(s, '2026-12-07').sleep.quality, 4);
  assert.equal(dayReport(s, '2026-12-06').sleep, null);
});

test('repas à 23:59 et 00:01 sur deux jours distincts', () => {
  const s = createStore(mem());
  s.addEntry('meal', { ts: '2026-12-06T23:59:00', ml: 50 });
  s.addEntry('meal', { ts: '2026-12-07T00:01:00', ml: 60 });
  assert.equal(dayReport(s, '2026-12-06').totalMl, 50);
  assert.equal(dayReport(s, '2026-12-07').totalMl, 60);
});

test('couches et crampes comptées', () => {
  const s = createStore(mem());
  s.addEntry('diaper', { ts: '2026-12-07T09:00:00', stool: true, urine: true });
  s.addEntry('diaper', { ts: '2026-12-07T12:00:00', urine: true });
  s.addEntry('seizure', { ts: '2026-12-07T15:00:00', minutes: 2, intensity: 3 });
  const r = dayReport(s, '2026-12-07');
  assert.equal(r.diapers.stool, 1);
  assert.equal(r.diapers.urine, 2);
  assert.equal(r.seizures, 1);
});

test('rapport hebdo : 7 jours et moyenne', () => {
  const s = createStore(mem());
  s.addEntry('meal', { ts: '2026-12-07T08:00:00', ml: 700 });
  const w = weekReport(s, '2026-12-07');
  assert.equal(w.days.length, 7);
  assert.equal(w.avgMl, 100);
});

test('hydratation : boissons ajoutées au total des liquides', () => {
  const s = createStore(mem());
  s.addEntry('meal', { ts: '2026-12-07T08:00:00', ml: 150 });
  s.addEntry('drink', { ts: '2026-12-07T10:00:00', ml: 100, what: 'Wasser' });
  const r = dayReport(s, '2026-12-07');
  assert.equal(r.drinkMl, 100);
  assert.equal(r.fluidMl, 250);
});

test('humeur, médicaments et mesures du jour', () => {
  const s = createStore(mem());
  s.addEntry('mood', { ts: '2026-12-07T18:00:00', score: 4 });
  s.addEntry('med', { ts: '2026-12-07T08:00:00', name: 'Vitamin D' });
  s.addEntry('vitals', { ts: '2026-12-07T09:00:00', weight: 14.2, temp: 36.8 });
  const r = dayReport(s, '2026-12-07');
  assert.equal(r.mood, 4);
  assert.equal(r.meds, 1);
  assert.equal(r.vitals.weight, 14.2);
  assert.equal(r.vitals.temp, 36.8);
});

test('jour sans humeur ni mesure : valeurs nulles', () => {
  const r = dayReport(createStore(mem()), '2026-12-07');
  assert.equal(r.mood, null);
  assert.equal(r.vitals, null);
  assert.equal(r.fluidMl, 0);
});

import { nextMeal, trend, handover } from '../www/js/report.js';

test('nextMeal : prochain horaire du jour, en minutes', () => {
  const r = nextMeal(['08:00', '12:00'], new Date('2026-12-07T09:30:00'));
  assert.equal(r.time, '12:00');
  assert.equal(r.minutes, 150);
});

test('nextMeal : après le dernier repas → premier horaire du lendemain', () => {
  const r = nextMeal(['08:00', '12:00'], new Date('2026-12-07T21:00:00'));
  assert.equal(r.time, '08:00');
  assert.equal(r.minutes, 660);
});

test('nextMeal : aucun horaire → null', () => {
  assert.equal(nextMeal([], new Date('2026-12-07T09:30:00')), null);
});

test('trend : une valeur par jour, null si aucune donnée', () => {
  const s = createStore(mem());
  s.addEntry('meal', { ts: '2026-12-07T08:00:00', ml: 120 });
  s.addEntry('drink', { ts: '2026-12-07T09:00:00', ml: 80 });
  s.addEntry('vitals', { ts: '2026-12-06T09:00:00', weight: 14.2 });
  const f = trend(s, '2026-12-07', 3, 'fluid');
  assert.equal(f.length, 3);
  assert.equal(f[2].value, 200);
  assert.equal(f[0].value, 0);
  const w = trend(s, '2026-12-07', 3, 'weight');
  assert.equal(w[1].value, 14.2);
  assert.equal(w[2].value, null);
});

test('trend : crampes et sommeil', () => {
  const s = createStore(mem());
  s.addEntry('seizure', { ts: '2026-12-07T10:00:00', minutes: 2 });
  s.addEntry('sleep', { ts: '2026-12-06T21:00:00', end: '2026-12-07T06:30:00', quality: 4 });
  assert.equal(trend(s, '2026-12-07', 1, 'seizures')[0].value, 1);
  assert.equal(trend(s, '2026-12-07', 1, 'sleep')[0].value, 4);
});

test('handover : résumé pour le soignant', () => {
  const s = createStore(mem());
  s.addEntry('meal', { ts: '2026-12-07T12:00:00', ml: 150, food: 'Sondennahrung', reflux: 'Nein', tolerance: 'gut' });
  s.addEntry('diaper', { ts: '2026-12-07T11:30:00', stool: true });
  s.addEntry('nextmeal', { ts: '2026-12-07T12:05:00', food: 'Tee', ml: 100, prepared: 'Ja' });
  const t = handover(s, new Date('2026-12-07T13:00:00'));
  assert.match(t, /Letzte Mahlzeit: 12:00/);
  assert.match(t, /150 ml/);
  assert.match(t, /Letzte Windel: 11:30/);
  assert.match(t, /Nächste Mahlzeit: Tee/);
});

test('handover : journée vide sans erreur', () => {
  const t = handover(createStore(mem()), new Date('2026-12-07T13:00:00'));
  assert.match(t, /Letzte Mahlzeit: noch keine/);
});

test('les rendez-vous ne comptent pas comme saisie du jour', () => {
  const s = createStore(mem());
  s.addEntry('appt', { ts: '2026-12-07T15:00:00', title: 'Kinderarzt' });
  assert.match(dayReport(s, '2026-12-07').text, /keine Einträge/);
});
