// ui.js — Oberfläche von Lio Tagesprotokoll (alle Texte auf Deutsch)
import { createStore, localIso } from './store.js';
import { dayReport, weekReport, addDays } from './report.js';
import { computeSchedule, applySchedule, askPermission } from './reminders.js';

const store = createStore(window.localStorage);
const view = document.getElementById('view');
const dlg = document.getElementById('dlg');
let tab = 'heute';

// ---------- Hilfsfunktionen ----------
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => localIso(new Date()).slice(0, 10);
const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const nowDt = () => `${todayStr()}T${nowTime()}`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtDay = (d) => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

const TYPE_LABEL = { meal: 'Mahlzeit', diaper: 'Windel', sleep: 'Schlaf', seizure: 'Krampf', bath: 'Bad', nextmeal: 'Nächste Mahlzeit' };

// Beschreibung eines Eintrags für die Zeitleiste
function describe(e) {
  switch (e.type) {
    case 'meal': return `${e.ml || '?'} ml${e.food ? ' · ' + esc(e.food) : ''}${e.reflux === 'Ja' ? ' · Rückfluss' : ''}${e.speed ? ' · ' + esc(e.speed) : ''}`;
    case 'diaper': return [e.stool && 'Stuhlgang', e.urine && 'Pipi'].filter(Boolean).join(' + ') || 'frische Windel';
    case 'sleep': return `Schlaf bis ${e.end ? e.end.slice(11, 16) : '?'} · Qualität ${e.quality ?? '–'}/5`;
    case 'seizure': return `${e.minutes || '?'} Min · Stärke ${e.intensity ?? '–'}/5${e.trigger ? ' · ' + esc(e.trigger) : ''}`;
    case 'bath': return 'gebadet';
    case 'nextmeal': return `${esc(e.food || '')} ${e.ml ? e.ml + ' ml' : ''}${e.prepared === 'Ja' ? ' · gerichtet' : ''}`;
    default: return '';
  }
}

// ---------- Formulare ----------
const SCALE = ['1', '2', '3', '4', '5'];
const FORMS = {
  meal: { title: 'Mahlzeit', fields: [
    { n: 'time', l: 'Uhrzeit', t: 'time' },
    { n: 'food', l: 'Was bekam er?', t: 'text' },
    { n: 'ml', l: 'Menge (ml)', t: 'number' },
    { n: 'speed', l: 'Schnelligkeit', t: 'choice', o: ['langsam', 'normal', 'schnell'] },
    { n: 'reflux', l: 'Rückfluss?', t: 'choice', o: ['Nein', 'Ja'] },
    { n: 'tolerance', l: 'Gut vertragen?', t: 'choice', o: ['gut', 'mäßig', 'schlecht'] },
    { n: 'satiety', l: 'Sättigung (1 = hungrig, 5 = satt)', t: 'choice', o: SCALE },
    { n: 'note', l: 'Notiz', t: 'area' },
  ] },
  diaper: { title: 'Windel', fields: [
    { n: 'time', l: 'Uhrzeit', t: 'time' },
    { n: 'stool', l: 'Stuhlgang?', t: 'bool' },
    { n: 'urine', l: 'Pipi?', t: 'bool' },
    { n: 'note', l: 'Notiz', t: 'area' },
  ] },
  sleep: { title: 'Schlaf', fields: [
    { n: 'start', l: 'Schlafenszeit', t: 'datetime' },
    { n: 'end', l: 'Aufwachzeit', t: 'datetime' },
    { n: 'quality', l: 'Schlafqualität nachts (1 = schlecht, 5 = gut)', t: 'choice', o: SCALE },
    { n: 'note', l: 'Notiz', t: 'area' },
  ] },
  seizure: { title: 'Krampf', fields: [
    { n: 'time', l: 'Uhrzeit', t: 'time' },
    { n: 'minutes', l: 'Dauer (Minuten)', t: 'number' },
    { n: 'intensity', l: 'Stärke (1 = leicht, 5 = stark)', t: 'choice', o: SCALE },
    { n: 'trigger', l: 'Auslöser / Situation', t: 'text' },
    { n: 'note', l: 'Notiz', t: 'area' },
  ] },
  bath: { title: 'Bad', fields: [
    { n: 'time', l: 'Uhrzeit', t: 'time' },
    { n: 'note', l: 'Notiz', t: 'area' },
  ] },
  nextmeal: { title: 'Nächste Mahlzeit', fields: [
    { n: 'food', l: 'Was bekommt er als Nächstes?', t: 'text' },
    { n: 'ml', l: 'Menge (ml)', t: 'number' },
    { n: 'prepared', l: 'Schon gerichtet?', t: 'choice', o: ['Nein', 'Ja'] },
  ] },
};

function fieldHtml(f) {
  const id = `f_${f.n}`;
  if (f.t === 'time') return `<label>${f.l}<input id="${id}" type="time" value="${nowTime()}"></label>`;
  if (f.t === 'datetime') return `<label>${f.l}<input id="${id}" type="datetime-local" value="${nowDt()}"></label>`;
  if (f.t === 'number') return `<label>${f.l}<input id="${id}" type="number" inputmode="decimal" min="0"></label>`;
  if (f.t === 'text') return `<label>${f.l}<input id="${id}" type="text" autocomplete="off"></label>`;
  if (f.t === 'area') return `<label>${f.l}<textarea id="${id}" rows="2"></textarea></label>`;
  const opts = f.t === 'bool' ? ['Nein', 'Ja'] : f.o;
  return `<div class="lbl">${f.l}<div class="seg" data-seg="${f.n}">${opts.map((o) => `<button type="button" data-v="${o}">${o}</button>`).join('')}</div></div>`;
}

function openForm(type) {
  const def = FORMS[type];
  dlg.innerHTML = `<form method="dialog"><h2>${def.title}</h2>${def.fields.map(fieldHtml).join('')}
    <div class="row"><button class="btn ghost" value="cancel">Abbrechen</button><button class="btn" id="save" value="ok">Speichern</button></div></form>`;
  dlg.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
    b.parentElement.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
  }));
  dlg.querySelector('#save').addEventListener('click', (ev) => {
    ev.preventDefault();
    const data = {};
    for (const f of def.fields) {
      let v;
      if (f.t === 'choice' || f.t === 'bool') v = dlg.querySelector(`[data-seg="${f.n}"] .on`)?.dataset.v;
      else v = dlg.querySelector(`#f_${f.n}`).value;
      if (v !== undefined && v !== '') data[f.n] = f.t === 'bool' ? v === 'Ja' : v;
    }
    saveEntry(type, data);
    dlg.close();
  });
  dlg.showModal();
}

// Formularwerte → Eintrag (ts im lokalen Format)
function saveEntry(type, d) {
  let ts = `${todayStr()}T${d.time || nowTime()}:00`;
  const extra = { ...d };
  delete extra.time;
  if (type === 'sleep') {
    ts = (d.start || nowDt()) + ':00';
    extra.end = (d.end || nowDt()) + ':00';
    delete extra.start;
  }
  if (type === 'diaper') { extra.stool = !!d.stool; extra.urine = !!d.urine; }
  if (extra.ml) extra.ml = Number(extra.ml);
  if (extra.minutes) extra.minutes = Number(extra.minutes);
  store.addEntry(type, { ...extra, ts });
  reschedule();
  render();
}

// ---------- Erinnerungen ----------
function reschedule() {
  const list = computeSchedule(store.getSettings(), store.listEntries({}));
  applySchedule(list).catch(() => {});
}

// ---------- Ansichten ----------
function viewHeute() {
  const d = todayStr();
  const r = dayReport(store, d);
  const entries = store.listEntries({ from: d, to: d });
  const next = store.listEntries({ type: 'nextmeal' }).pop();
  const bathAgo = r.lastBath ? Math.round((new Date(d) - new Date(r.lastBath)) / 864e5) : null;
  return `
    <section class="card hero"><h1>Lio</h1><p>${fmtDay(d)}</p></section>
    <section class="grid2">
      <div class="tile t-mint"><small>Mahlzeiten</small><b>${r.meals}</b><small>${r.totalMl} ml gesamt</small></div>
      <div class="tile t-ice"><small>Windeln</small><b>${r.diapers.total}</b><small>Stuhl ${r.diapers.stool} · Pipi ${r.diapers.urine}</small></div>
      <div class="tile t-lav"><small>Schlaf</small><b>${r.sleep ? (r.sleep.quality ?? '–') + '/5' : '–'}</b><small>letzte Nacht</small></div>
      <div class="tile t-sun"><small>Zuletzt gebadet</small><b>${bathAgo === null ? '–' : bathAgo === 0 ? 'heute' : 'vor ' + bathAgo + ' T.'}</b><small>Krämpfe heute: ${r.seizures}</small></div>
    </section>
    <section class="card"><h2>Nächste Mahlzeit</h2>
      <p class="muted">${next ? describe(next) : 'Noch nichts geplant.'}</p>
      <button class="btn ghost" data-form="nextmeal">Planen</button></section>
    <section class="card"><h2>Verlauf heute</h2>
      ${entries.length ? `<ul class="tl">${entries.map((e) => `<li><time>${e.ts.slice(11, 16)}</time><span><b>${TYPE_LABEL[e.type]}</b><br><span class="muted">${describe(e)}</span></span><button class="x" data-del="${e.id}" aria-label="Eintrag löschen">×</button></li>`).join('')}</ul>`
        : '<p class="muted">Noch keine Einträge. Tippe unten auf „Eintrag“.</p>'}</section>`;
}

function viewEintrag() {
  return `<section class="card"><h1>Eintrag</h1><p class="muted">Was ist gerade passiert?</p></section>
    <section class="quick">
      <button class="btn" data-form="meal">Mahlzeit</button>
      <button class="btn" data-form="diaper">Windel</button>
      <button class="btn" data-form="sleep">Schlaf</button>
      <button class="btn" data-form="seizure">Krampf</button>
      <button class="btn" data-form="bath">Bad</button>
      <button class="btn" data-form="nextmeal">Nächste Mahlzeit</button>
    </section>`;
}

function viewBerichte() {
  const d = todayStr();
  const w = weekReport(store, d);
  const max = Math.max(1, ...w.days.map((x) => x.totalMl));
  return `<section class="card"><h1>Berichte</h1></section>
    <section class="card"><h2>Heute</h2><p>${esc(dayReport(store, d).text)}</p></section>
    <section class="card"><h2>Trinkmenge der Woche (Ø ${w.avgMl} ml/Tag)</h2>
      <div class="bars">${w.days.map((x) => `<div><span>${x.totalMl}</span><i style="height:${Math.round((x.totalMl / max) * 90)}px"></i><span>${new Date(x.date + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short' })}</span></div>`).join('')}</div>
      ${w.flags.map((f) => `<p class="flag">${esc(f)}</p>`).join('')}</section>
    <section class="card"><h2>Arztbericht</h2><p class="muted">PDF der letzten 7 Tage zum Teilen oder Ausdrucken.</p>
      <button class="btn" id="pdf">PDF erstellen</button></section>`;
}

function viewEinstellungen() {
  const s = store.getSettings();
  return `<section class="card"><h1>Einstellungen</h1></section>
    <section class="card"><form id="set">
      <div class="lbl">Erinnerungen<div class="seg" data-seg="remindersOn"><button type="button" data-v="1" class="${s.remindersOn ? 'on' : ''}">An</button><button type="button" data-v="0" class="${s.remindersOn ? '' : 'on'}">Aus</button></div></div>
      <label>Mahlzeiten (Uhrzeiten, mit Komma)<input id="s_meals" value="${esc(s.mealTimes.join(', '))}"></label>
      <label>Windel-Erinnerung nach (Stunden)<input id="s_diaper" type="number" min="1" value="${s.diaperHours}"></label>
      <label>Bad-Erinnerung alle (Tage)<input id="s_bath" type="number" min="1" value="${s.bathDays}"></label>
      <div class="row"><label>Schlafenszeit<input id="s_bed" type="time" value="${s.bedtime}"></label><label>Aufwachzeit<input id="s_wake" type="time" value="${s.wakeup}"></label></div>
      <button class="btn" type="submit">Speichern</button>
    </form></section>
    <section class="card"><h2>Daten</h2><p class="muted">Alles bleibt auf diesem Handy. Sichere die Daten als Datei.</p>
      <div class="row"><button class="btn ghost" id="exp">Exportieren</button><button class="btn ghost" id="imp">Importieren</button></div>
      <input type="file" id="file" accept="application/json" hidden></section>`;
}

function render() {
  view.innerHTML = { heute: viewHeute, eintrag: viewEintrag, berichte: viewBerichte, einstellungen: viewEinstellungen }[tab]();
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  bind();
}

function bind() {
  view.querySelectorAll('[data-form]').forEach((b) => b.addEventListener('click', () => openForm(b.dataset.form)));
  view.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
    if (confirm('Diesen Eintrag löschen?')) { store.deleteEntry(b.dataset.del); reschedule(); render(); }
  }));
  const pdf = view.querySelector('#pdf');
  if (pdf) pdf.addEventListener('click', async () => {
    const { exportDoctorPdf } = await import('./pdf.js');
    await exportDoctorPdf(store, addDays(todayStr(), -6), todayStr());
  });
  const set = view.querySelector('#set');
  if (set) {
    set.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
      b.parentElement.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
    }));
    set.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const times = set.querySelector('#s_meals').value.split(',').map((t) => t.trim()).filter((t) => /^\d{1,2}:\d{2}$/.test(t)).map((t) => t.padStart(5, '0'));
      store.setSettings({
        remindersOn: set.querySelector('[data-seg="remindersOn"] .on').dataset.v === '1',
        mealTimes: times,
        diaperHours: Number(set.querySelector('#s_diaper').value) || 3,
        bathDays: Number(set.querySelector('#s_bath').value) || 3,
        bedtime: set.querySelector('#s_bed').value,
        wakeup: set.querySelector('#s_wake').value,
      });
      await askPermission();
      reschedule();
      alert('Gespeichert.');
    });
    view.querySelector('#exp').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([store.exportJson()], { type: 'application/json' }));
      a.download = `lio-daten-${todayStr()}.json`;
      a.click();
    });
    const file = view.querySelector('#file');
    view.querySelector('#imp').addEventListener('click', () => file.click());
    file.addEventListener('change', async () => {
      try { store.importJson(await file.files[0].text()); reschedule(); alert('Daten importiert.'); }
      catch (e) { alert('Datei ungültig – bestehende Daten bleiben unverändert.'); }
    });
  }
}

document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); window.scrollTo(0, 0); }));
render();
askPermission().then(reschedule).catch(() => {});
