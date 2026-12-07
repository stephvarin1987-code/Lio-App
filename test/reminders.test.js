// Tests du calcul des rappels (fonction pure)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeSchedule } from '../www/js/reminders.js';
import { DEFAULT_SETTINGS } from '../www/js/store.js';

const S = { ...DEFAULT_SETTINGS, mealTimes: ['12:00'], bedtime: '20:30', wakeup: '07:00' };
const at = (s) => new Date(s);

test('repas de 12:00 avec now=13:00 → demain 12:00', () => {
  const list = computeSchedule(S, [], at('2026-12-07T13:00:00'));
  const meal = list.find(r => r.kind === 'meal');
  assert.equal(meal.at.getDate(), 8);
  assert.equal(meal.at.getHours(), 12);
});

test('bain il y a 4 jours → rappel bain proche', () => {
  const entries = [{ type: 'bath', ts: '2026-12-03T18:00:00' }];
  const list = computeSchedule(S, entries, at('2026-12-07T13:00:00'));
  const bath = list.find(r => r.kind === 'bath');
  assert.ok(bath);
  assert.ok(bath.at - at('2026-12-07T13:00:00') <= 10 * 60 * 1000);
});

test('bain il y a 1 jour → pas de rappel bain immédiat', () => {
  const entries = [{ type: 'bath', ts: '2026-12-06T18:00:00' }];
  const list = computeSchedule(S, entries, at('2026-12-07T13:00:00'));
  const bath = list.find(r => r.kind === 'bath');
  assert.ok(!bath || bath.at > at('2026-12-08T00:00:00'));
});

test('couche : rappel N heures après la dernière', () => {
  const entries = [{ type: 'diaper', ts: '2026-12-07T12:00:00' }];
  const list = computeSchedule(S, entries, at('2026-12-07T13:00:00'));
  const d = list.find(r => r.kind === 'diaper');
  assert.equal(d.at.getHours(), 15);
});

test('rappels désactivés → liste vide', () => {
  assert.equal(computeSchedule({ ...S, remindersOn: false }, [], at('2026-12-07T13:00:00')).length, 0);
});

test('aucun rappel dans le passé', () => {
  const now = at('2026-12-07T23:00:00');
  for (const r of computeSchedule(S, [], now)) assert.ok(r.at > now);
});

test('ids stables et uniques', () => {
  const list = computeSchedule(S, [], at('2026-12-07T13:00:00'));
  assert.equal(new Set(list.map(r => r.id)).size, list.length);
});

test('médicament : rappel à l\'heure prévue (demain si passée)', () => {
  const s = { ...S, meds: [{ name: 'Vitamin D', dose: '1 Tropfen', time: '09:00' }] };
  const list = computeSchedule(s, [], at('2026-12-07T13:00:00'));
  const med = list.find(r => r.kind === 'med');
  assert.equal(med.at.getDate(), 8);
  assert.equal(med.at.getHours(), 9);
  assert.match(med.body, /Vitamin D/);
});

test('aucun médicament configuré : pas de rappel médicament', () => {
  assert.equal(computeSchedule(S, [], at('2026-12-07T13:00:00')).filter(r => r.kind === 'med').length, 0);
});

test('rendez-vous futur : rappel la veille 18:00 et 2 h avant', () => {
  const entries = [{ id: 'a1', type: 'appt', ts: '2026-12-10T15:00:00', title: 'Kinderarzt' }];
  const list = computeSchedule(S, entries, at('2026-12-07T13:00:00')).filter(r => r.kind === 'appt');
  assert.equal(list.length, 2);
  assert.ok(list.some(r => r.at.getDate() === 9 && r.at.getHours() === 18));
  assert.ok(list.some(r => r.at.getDate() === 10 && r.at.getHours() === 13));
});

test('rendez-vous passé : aucun rappel', () => {
  const entries = [{ id: 'a1', type: 'appt', ts: '2026-12-01T15:00:00', title: 'Alt' }];
  assert.equal(computeSchedule(S, entries, at('2026-12-07T13:00:00')).filter(r => r.kind === 'appt').length, 0);
});
