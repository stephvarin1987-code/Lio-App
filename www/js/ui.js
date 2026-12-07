// ui.js — Oberfläche von Lio Tagesprotokoll (alle Texte auf Deutsch)
import { createStore, localIso } from './store.js';
import { dayReport, weekReport, addDays, nextMeal, trend, handover } from './report.js';
import { computeSchedule, applySchedule, askPermission } from './reminders.js';
import { badge } from './icons.js';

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

const TYPE_LABEL = { meal: 'Mahlzeit', drink: 'Trinken', diaper: 'Windel', sleep: 'Schlaf', seizure: 'Krampf', bath: 'Bad', nextmeal: 'Nächste Mahlzeit', med: 'Medikament', vitals: 'Messwerte', mood: 'Stimmung', appt: 'Termin' };

// Beschreibung eines Eintrags für die Zeitleiste
function describe(e) {
  switch (e.type) {
    case 'meal': return `${e.ml || '?'} ml${e.food ? ' · ' + esc(e.food) : ''}${e.reflux === 'Ja' ? ' · Rückfluss' : ''}${e.speed ? ' · ' + esc(e.speed) : ''}`;
    case 'drink': return `${e.ml || '?'} ml${e.what ? ' · ' + esc(e.what) : ''}`;
    case 'diaper': return [e.stool && 'Stuhlgang', e.urine && 'Pipi'].filter(Boolean).join(' + ') || 'frische Windel';
    case 'sleep': return `Schlaf bis ${e.end ? e.end.slice(11, 16) : '?'} · Qualität ${e.quality ?? '–'}/5`;
    case 'seizure': return `${e.minutes || '?'} Min · Stärke ${e.intensity ?? '–'}/5${e.trigger ? ' · ' + esc(e.trigger) : ''}`;
    case 'bath': return 'gebadet';
    case 'nextmeal': return `${esc(e.food || '')} ${e.ml ? e.ml + ' ml' : ''}${e.prepared === 'Ja' ? ' · gerichtet' : ''}`;
    case 'med': return `${esc(e.name || '')}${e.dose ? ' · ' + esc(e.dose) : ''}`;
    case 'vitals': return [e.weight && `${e.weight} kg`, e.temp && `${e.temp} °C`].filter(Boolean).join(' · ');
    case 'appt': return `${esc(e.title || '')}${e.note ? ' · ' + esc(e.note) : ''}`;
    case 'mood': return `Stimmung ${e.score}/5${e.note ? ' · ' + esc(e.note) : ''}`;
    default: return '';
  }
}

// Begrüßung je nach Tageszeit
const greeting = () => { const h = new Date().getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend'; };

// Foto verkleinern (quadratisch zugeschnitten, 320 px) und als JPEG-Text speichern
async function toAvatar(file) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = 320;
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 320, 320);
  return c.toDataURL('image/jpeg', 0.85);
}

// ---------- Formulare ----------
const SCALE = ['1', '2', '3', '4', '5'];

// Felder pro Eintragstyp (t: time, datetime, range, number, text, area, choice, bool)
function forms() {
  const s = store.getSettings();
  return {
    meal: { title: 'Mahlzeit', fields: [
      { n: 'time', l: 'Uhrzeit', t: 'time' },
      { n: 'food', l: 'Was bekam er?', t: 'text', presets: s.presets },
      { n: 'ml', l: 'Menge', t: 'range', max: 200 },
      { n: 'speed', l: 'Schnelligkeit', t: 'choice', o: ['langsam', 'normal', 'schnell'] },
      { n: 'reflux', l: 'Rückfluss?', t: 'choice', o: ['Nein', 'Ja'] },
      { n: 'tolerance', l: 'Gut vertragen?', t: 'choice', o: ['gut', 'mäßig', 'schlecht'] },
      { n: 'satiety', l: 'Sättigung (1 = hungrig, 5 = satt)', t: 'choice', o: SCALE },
      { n: 'note', l: 'Notiz', t: 'area' },
    ] },
    drink: { title: 'Trinken', fields: [
      { n: 'time', l: 'Uhrzeit', t: 'time' },
      { n: 'what', l: 'Was?', t: 'choice', o: ['Wasser', 'Tee', 'Sonde spülen', 'Sonstiges'] },
      { n: 'ml', l: 'Menge', t: 'range', max: 200 },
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
      { n: 'food', l: 'Was bekommt er als Nächstes?', t: 'text', presets: s.presets },
      { n: 'ml', l: 'Menge', t: 'range', max: 200 },
      { n: 'prepared', l: 'Schon gerichtet?', t: 'choice', o: ['Nein', 'Ja'] },
    ] },
    med: { title: 'Medikament', fields: [
      { n: 'time', l: 'Uhrzeit', t: 'time' },
      s.meds.length
        ? { n: 'name', l: 'Medikament', t: 'choice', o: s.meds.map((m) => m.name) }
        : { n: 'name', l: 'Medikament', t: 'text' },
      { n: 'dose', l: 'Dosis', t: 'text' },
    ] },
    vitals: { title: 'Messwerte', fields: [
      { n: 'time', l: 'Uhrzeit', t: 'time' },
      { n: 'weight', l: 'Gewicht (kg)', t: 'number', step: '0.1' },
      { n: 'temp', l: 'Temperatur (°C)', t: 'number', step: '0.1' },
      { n: 'note', l: 'Notiz', t: 'area' },
    ] },
    appt: { title: 'Termin', fields: [
      { n: 'when', l: 'Datum und Uhrzeit', t: 'datetime' },
      { n: 'title', l: 'Wer / Was? (z. B. Kinderarzt)', t: 'text' },
      { n: 'note', l: 'Fragen und Notizen für den Termin', t: 'area' },
    ] },
    mood: { title: 'Stimmung', fields: [
      { n: 'time', l: 'Uhrzeit', t: 'time' },
      { n: 'score', l: 'Allgemeinzustand (1 = schlecht, 5 = sehr gut)', t: 'choice', o: SCALE },
      { n: 'note', l: 'Notiz', t: 'area' },
    ] },
  };
}

function fieldHtml(f) {
  const id = `f_${f.n}`;
  // Zeitfelder mit „Jetzt“-Knopf (Einstempeln)
  if (f.t === 'time' || f.t === 'datetime') {
    const type = f.t === 'time' ? 'time' : 'datetime-local';
    const val = f.t === 'time' ? nowTime() : nowDt();
    return `<div class="lbl"><label for="${id}">${f.l}</label><div class="row"><input id="${id}" type="${type}" value="${val}"><button type="button" class="btn ghost now" data-now="${id}" data-kind="${f.t}">Jetzt</button></div></div>`;
  }
  if (f.t === 'range') return `<label>${f.l}: <span class="rv" id="${id}_v">0 ml</span><input id="${id}" type="range" min="0" max="${f.max}" step="5" value="0"></label>`;
  if (f.t === 'number') return `<label>${f.l}<input id="${id}" type="number" inputmode="decimal" min="0" step="${f.step || 1}"></label>`;
  if (f.t === 'text') {
    const chips = f.presets?.length ? `<div class="chips" data-presets="${id}">${f.presets.map((p) => `<button type="button" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : '';
    return `<label>${f.l}<input id="${id}" type="text" autocomplete="off"></label>${chips}`;
  }
  if (f.t === 'area') return `<label>${f.l}<textarea id="${id}" rows="2"></textarea></label>`;
  const opts = f.t === 'bool' ? ['Nein', 'Ja'] : f.o;
  return `<div class="lbl">${f.l}<div class="seg" data-seg="${f.n}">${opts.map((o) => `<button type="button" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
}

function openForm(type, entry = null) {
  const def = forms()[type];
  dlg.innerHTML = `<form method="dialog"><h2>${def.title}${entry ? ' bearbeiten' : ''}</h2>${def.fields.map(fieldHtml).join('')}
    <div class="row"><button class="btn ghost" value="cancel">Abbrechen</button><button class="btn" id="save" value="ok">Speichern</button></div></form>`;

  dlg.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
    b.parentElement.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
  }));
  // „Jetzt“: aktuelle Zeit eintragen
  dlg.querySelectorAll('[data-now]').forEach((b) => b.addEventListener('click', () => {
    dlg.querySelector('#' + b.dataset.now).value = b.dataset.kind === 'time' ? nowTime() : nowDt();
  }));
  // Schieberegler: Wert anzeigen
  dlg.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => {
    dlg.querySelector(`#${r.id}_v`).textContent = `${r.value} ml`;
  }));
  // Gespeicherte Mahlzeiten: Klick füllt das Textfeld
  dlg.querySelectorAll('[data-presets] button').forEach((b) => b.addEventListener('click', () => {
    dlg.querySelector('#' + b.parentElement.dataset.presets).value = b.dataset.p;
  }));

  // Bearbeiten: vorhandene Werte einsetzen
  if (entry) {
    for (const f of def.fields) {
      const v = entryVal(type, f, entry);
      if (v === undefined || v === null) continue;
      const input = dlg.querySelector(`#f_${f.n}`);
      if (f.t === 'choice' || f.t === 'bool') {
        const want = f.t === 'bool' ? (v ? 'Ja' : 'Nein') : String(v);
        dlg.querySelectorAll(`[data-seg="${f.n}"] button`).forEach((b) => b.classList.toggle('on', b.dataset.v === want));
      } else if (input) {
        input.value = v;
        if (f.t === 'range') dlg.querySelector(`#${input.id}_v`).textContent = `${v} ml`;
      }
    }
  }

  dlg.querySelector('#save').addEventListener('click', (ev) => {
    ev.preventDefault();
    const data = {};
    for (const f of def.fields) {
      let v;
      if (f.t === 'choice' || f.t === 'bool') v = dlg.querySelector(`[data-seg="${f.n}"] .on`)?.dataset.v;
      else v = dlg.querySelector(`#f_${f.n}`).value;
      if (f.t === 'range' && Number(v) === 0) v = undefined; // 0 = nicht angegeben
      if (v !== undefined && v !== '') data[f.n] = f.t === 'bool' ? v === 'Ja' : v;
    }
    saveEntry(type, data, entry);
    dlg.close();
  });
  dlg.showModal();
}

// Formularwerte → Eintrag (ts im lokalen Format)
// Wert eines Formularfelds aus einem vorhandenen Eintrag (für Bearbeiten)
function entryVal(type, f, e) {
  if (f.t === 'time') return e.ts.slice(11, 16);
  if (type === 'sleep' && f.n === 'start') return e.ts.slice(0, 16);
  if (type === 'sleep' && f.n === 'end') return e.end ? e.end.slice(0, 16) : undefined;
  if (type === 'appt' && f.n === 'when') return e.ts.slice(0, 16);
  return e[f.n];
}

function saveEntry(type, d, editing = null) {
  let ts = `${editing ? editing.ts.slice(0, 10) : todayStr()}T${d.time || nowTime()}:00`;
  const extra = { ...d };
  delete extra.time;
  if (type === 'sleep') {
    ts = (d.start || nowDt()) + ':00';
    extra.end = (d.end || nowDt()) + ':00';
    delete extra.start;
  }
  if (type === 'appt') { ts = (d.when || nowDt()) + ':00'; delete extra.when; }
  if (type === 'diaper') { extra.stool = !!d.stool; extra.urine = !!d.urine; }
  for (const k of ['ml', 'minutes', 'weight', 'temp', 'score']) if (extra[k] !== undefined) extra[k] = Number(extra[k]);
  if (editing) store.updateEntry(editing.id, { ...extra, ts });
  else store.addEntry(type, { ...extra, ts });
  reschedule();
  render();
}

// ---------- Erinnerungen ----------
function reschedule() {
  const list = computeSchedule(store.getSettings(), store.listEntries({}));
  applySchedule(list).catch(() => {});
}

// ---------- Ansichten ----------
const tile = (cls, icon, label, big, small, size = '') =>
  `<div class="tile ${cls} ${size}"><span class="ic">${badge(icon)}<small>${label}</small></span><b>${big}</b><small>${small}</small></div>`;

function viewHeute() {
  const d = todayStr();
  const s = store.getSettings();
  const r = dayReport(store, d);
  const entries = store.listEntries({ from: d, to: d });
  const next = store.listEntries({ type: 'nextmeal' }).pop();
  const bathAgo = r.lastBath ? Math.round((new Date(d) - new Date(r.lastBath)) / 864e5) : null;
  const lastV = store.listEntries({ type: 'vitals' }).pop();
  const nm = nextMeal(s.mealTimes);
  const left = nm ? `${Math.floor(nm.minutes / 60) ? Math.floor(nm.minutes / 60) + ' Std. ' : ''}${nm.minutes % 60} Min.` : '';
  const appt = store.listEntries({ type: 'appt' }).filter((e) => new Date(e.ts) > new Date())[0];
  const lastMeal = store.listEntries({ from: d, to: d, type: 'meal' }).pop();
  const medsToday = store.listEntries({ from: d, to: d, type: 'med' });
  const sleepSpan = r.sleep && r.sleep.end ? `${r.sleep.start.slice(11, 16)} – ${r.sleep.end.slice(11, 16)} Uhr` : '';
  const goal = s.drinkGoal ? ` / ${s.drinkGoal} ml` : '';
  return `
    <section class="card hero"><label class="avatar"><img src="${s.photo || 'logo.svg'}" alt="Profilfoto von Lio"><span>+</span><input type="file" accept="image/*" id="photo" aria-label="Profilfoto ändern"></label><h1>${greeting()}, Lio!</h1><p>${fmtDay(d)}</p><button class="btn" data-go="eintrag">Eintrag machen</button></section>
    <section class="bento">
      ${tile('t-mint', 'meal', 'Mahlzeiten', r.meals, `${r.totalMl} ml Sonde${lastMeal ? `<br>zuletzt ${lastMeal.ts.slice(11, 16)} Uhr` : ''}`, 't-tall')}
      ${tile('t-teal', 'drink', 'Flüssigkeit', `${r.fluidMl} ml`, `gesamt${goal}`)}
      ${tile('t-ice', 'diaper', 'Windeln', r.diapers.total, `Stuhl ${r.diapers.stool} · Pipi ${r.diapers.urine}`)}
      ${tile('t-lav', 'sleep', 'Schlaf', r.sleep ? (r.sleep.quality ?? '–') + '/5' : '–', r.sleep ? `<span class="dots">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= (r.sleep.quality || 0) ? 'on' : ''}"></i>`).join('')}</span>${sleepSpan}` : 'letzte Nacht noch nicht erfasst', 't-wide')}
      ${tile('t-wheat', 'seizure', 'Krämpfe', r.seizures, 'heute')}
      ${tile('t-sage', 'bath', 'Gebadet', bathAgo === null ? '–' : bathAgo === 0 ? 'heute' : 'vor ' + bathAgo + ' T.', '')}
      ${tile('t-ice', 'med', 'Medikamente', r.meds, medsToday.length ? medsToday.map((m) => esc(m.name)).join('<br>') : (s.meds.length ? `von ${s.meds.length} geplant` : 'heute gegeben'), 't-tall')}
      ${tile('t-sun', 'mood', 'Stimmung', r.mood === null ? '–' : r.mood + '/5', 'heute')}
      ${tile('t-wheat', 'vitals', 'Messwerte', lastV ? [lastV.weight && lastV.weight + ' kg', lastV.temp && lastV.temp + ' °C'].filter(Boolean).join('<br>') || '–' : '–', lastV ? lastV.ts.slice(0, 10).split('-').reverse().join('.') : 'noch nichts')}
    </section>
    <section class="card"><h2>Nächste Mahlzeit</h2>
      ${nm ? `<p><b style="font-size:22px">in ${left}</b> <span class="muted">um ${nm.time} Uhr</span></p>` : ''}
      <p class="muted">${next ? describe(next) : 'Noch nichts geplant.'}</p>
      <button class="btn ghost" data-form="nextmeal">Planen</button></section>
    ${appt ? `<section class="card"><h2>Nächster Termin</h2><p><b>${new Date(appt.ts).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}, ${appt.ts.slice(11, 16)} Uhr</b> · ${esc(appt.title || '')}</p>${appt.note ? `<p class="muted">${esc(appt.note)}</p>` : ''}<button class="btn ghost" data-edit="${appt.id}">Bearbeiten</button></section>` : ''}
    <section class="card"><h2>Verlauf heute</h2>
      ${entries.length ? `<ul class="tl">${entries.map((e) => `<li><time>${e.ts.slice(11, 16)}</time><span data-edit="${e.id}" role="button" tabindex="0"><b>${TYPE_LABEL[e.type]}</b><br><span class="muted">${describe(e)}</span></span><button class="x" data-del="${e.id}" aria-label="Eintrag löschen">×</button></li>`).join('')}</ul>`
        : '<p class="muted">Noch keine Einträge. Tippe unten auf „Eintrag“.</p>'}</section>`;
}

function viewEintrag() {
  const btn = (f, icon, label) => `<button class="btn" data-form="${f}">${badge(icon)}${label}</button>`;
  return `<section class="card"><h1>Eintrag</h1><p class="muted">Was ist gerade passiert?</p></section>
    <section class="quick">
      ${btn('meal', 'meal', 'Mahlzeit')}${btn('drink', 'drink', 'Trinken')}
      ${btn('diaper', 'diaper', 'Windel')}${btn('sleep', 'sleep', 'Schlaf')}
      ${btn('seizure', 'seizure', 'Krampf')}${btn('bath', 'bath', 'Bad')}
      ${btn('med', 'med', 'Medikament')}${btn('vitals', 'vitals', 'Messwerte')}
      ${btn('mood', 'mood', 'Stimmung')}${btn('nextmeal', 'next', 'Nächste Mahlzeit')}${btn('appt', 'appt', 'Termin')}
    </section>`;
}

let trendMetric = 'fluid';
let trendDays = 7;

// Diagramm als SVG: Balken (Flüssigkeit, Krämpfe) oder Linie (Schlaf, Gewicht)
function chartSvg(data, metric) {
  const W = 340, H = 150, padX = 10, padB = 24, padT = 12;
  const vals = data.map((x) => x.value).filter((v) => v !== null);
  if (!vals.length) return '<p class="muted">Noch keine Daten für diesen Zeitraum.</p>';
  const bars = metric === 'fluid' || metric === 'seizures';
  const max = Math.max(1, ...vals);
  const min = bars ? 0 : Math.min(...vals) - 0.5;
  const top = bars ? max : Math.max(...vals) + 0.5;
  const n = data.length, step = (W - padX * 2) / n;
  const y = (v) => padT + (1 - (v - min) / (top - min || 1)) * (H - padT - padB);
  let shapes = '';
  if (bars) {
    shapes = data.map((x, i) => x.value === null ? '' : `<rect x="${padX + i * step + step * 0.15}" y="${y(x.value)}" width="${step * 0.7}" height="${H - padB - y(x.value)}" rx="4" fill="#7ebca3"/>`).join('');
  } else {
    const pts = data.map((x, i) => x.value === null ? null : [padX + i * step + step / 2, y(x.value)]).filter(Boolean);
    shapes = `<polyline points="${pts.map((q) => q.join(',')).join(' ')}" fill="none" stroke="#4b8fb0" stroke-width="3" stroke-linejoin="round"/>` + pts.map((q) => `<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="#d19a2a"/>`).join('');
  }
  const lbl = (i) => data[i].date.slice(5).split('-').reverse().join('.');
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Verlauf">${shapes}
    <text x="${padX}" y="${H - 6}" font-size="11" fill="#6d7a6f">${lbl(0)}</text>
    <text x="${W - padX}" y="${H - 6}" font-size="11" fill="#6d7a6f" text-anchor="end">${lbl(n - 1)}</text>
    <text x="${W - padX}" y="${padT}" font-size="11" fill="#6d7a6f" text-anchor="end">max ${bars ? max : top - 0.5}</text></svg>`;
}

function viewBerichte() {
  const d = todayStr();
  const w = weekReport(store, d);
  const max = Math.max(1, ...w.days.map((x) => x.fluidMl));
  return `<section class="card"><h1>Berichte</h1></section>
    <section class="card"><h2>Heute</h2><p>${esc(dayReport(store, d).text)}</p></section>
    <section class="card"><h2>Flüssigkeit der Woche (Ø ${w.avgFluid} ml/Tag)</h2>
      <div class="bars">${w.days.map((x) => `<div><span>${x.fluidMl}</span><i style="height:${Math.round((x.fluidMl / max) * 90)}px"></i><span>${new Date(x.date + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short' })}</span></div>`).join('')}</div>
      ${w.flags.map((f) => `<p class="flag">${esc(f)}</p>`).join('')}</section>
    <section class="card"><h2>Trends</h2>
      <div class="chips" style="margin:8px 0">${[['fluid', 'Flüssigkeit'], ['sleep', 'Schlaf'], ['seizures', 'Krämpfe'], ['weight', 'Gewicht']].map(([k, l]) => `<button data-metric="${k}" class="${trendMetric === k ? 'on' : ''}">${l}</button>`).join('')}
        ${[7, 30].map((n) => `<button data-days="${n}" class="${trendDays === n ? 'on' : ''}">${n} Tage</button>`).join('')}</div>
      ${chartSvg(trend(store, d, trendDays, trendMetric), trendMetric)}</section>
    <section class="card"><h2>Übergabe an Betreuer</h2><p class="muted">Alles Wichtige des Tages in 30 Sekunden.</p>
      <button class="btn" id="handover">Übergabe anzeigen</button></section>
    <section class="card"><h2>Arztbericht</h2><p class="muted">PDF der letzten 7 Tage zum Teilen oder Ausdrucken.</p>
      <button class="btn" id="pdf">PDF erstellen</button></section>`;
}

function viewEinstellungen() {
  const s = store.getSettings();
  return `<section class="card"><h1>Einstellungen</h1></section>
    <section class="card"><h2>Profilfoto</h2>
      <div class="photo-row"><img src="${s.photo || 'logo.svg'}" alt="Profilfoto">
        <div class="row"><label class="btn ghost" style="text-align:center">Foto wählen<input type="file" accept="image/*" id="photo2" hidden></label>${s.photo ? '<button class="btn ghost" id="rmphoto">Entfernen</button>' : ''}</div></div></section>
    <section class="card"><h2>Gespeicherte Mahlzeiten</h2>
      <p class="muted">Erscheinen als Auswahl im Formular „Mahlzeit“.</p>
      <ul class="list">${s.presets.map((p, i) => `<li><span>${esc(p)}</span><button data-delpreset="${i}" aria-label="Entfernen">×</button></li>`).join('') || '<li class="muted">Noch keine Mahlzeiten gespeichert.</li>'}</ul>
      <div class="row" style="margin-top:10px"><input id="np" placeholder="z. B. Sondennahrung Standard"><button class="btn now" id="addpreset">Hinzufügen</button></div></section>
    <section class="card"><h2>Medikamente</h2>
      <ul class="list">${s.meds.map((m, i) => `<li><span>${esc(m.name)}${m.dose ? ' · ' + esc(m.dose) : ''} · ${esc(m.time)}</span><button data-delmed="${i}" aria-label="Entfernen">×</button></li>`).join('') || '<li class="muted">Noch keine Medikamente.</li>'}</ul>
      <div style="display:grid;gap:8px;margin-top:10px"><input id="mn" placeholder="Name"><input id="md" placeholder="Dosis (optional)"><div class="row"><input id="mt" type="time" value="08:00"><button class="btn now" id="addmed">Hinzufügen</button></div></div></section>
    <section class="card"><form id="set">
      <h2>Erinnerungen</h2>
      <div class="lbl">Erinnerungen<div class="seg" data-seg="remindersOn"><button type="button" data-v="1" class="${s.remindersOn ? 'on' : ''}">An</button><button type="button" data-v="0" class="${s.remindersOn ? '' : 'on'}">Aus</button></div></div>
      <label>Mahlzeiten (Uhrzeiten, mit Komma)<input id="s_meals" value="${esc(s.mealTimes.join(', '))}"></label>
      <label>Windel-Erinnerung nach (Stunden)<input id="s_diaper" type="number" min="1" value="${s.diaperHours}"></label>
      <label>Bad-Erinnerung alle (Tage)<input id="s_bath" type="number" min="1" value="${s.bathDays}"></label>
      <label>Flüssigkeitsziel pro Tag (ml, 0 = keins)<input id="s_goal" type="number" min="0" step="50" value="${s.drinkGoal}"></label>
      <div class="row"><label>Schlafenszeit<input id="s_bed" type="time" value="${s.bedtime}"></label><label>Aufwachzeit<input id="s_wake" type="time" value="${s.wakeup}"></label></div>
      <button class="btn" type="submit">Speichern</button>
    </form></section>
    <section class="card"><h2>Daten</h2><p class="muted">Alles bleibt auf diesem Handy. Sichere die Daten als Datei.</p>
      <div class="row"><button class="btn ghost" id="exp">Exportieren</button><button class="btn ghost" id="imp">Importieren</button></div>
      <input type="file" id="file" accept="application/json" hidden></section>`;
}

function render(animate = false) {
  view.innerHTML = { heute: viewHeute, eintrag: viewEintrag, berichte: viewBerichte, einstellungen: viewEinstellungen }[tab]();
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  bind();
  if (animate) {
    // gestaffeltes Einblenden aller Karten und Kacheln
    view.classList.add('anim');
    view.querySelectorAll(':scope > *, .tile, .quick .btn').forEach((el, i) => el.style.setProperty('--i', i));
    setTimeout(() => view.classList.remove('anim'), 1200);
  }
}

function bind() {
  view.querySelectorAll('[data-form]').forEach((b) => b.addEventListener('click', () => openForm(b.dataset.form)));
  view.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
    if (confirm('Diesen Eintrag löschen?')) { store.deleteEntry(b.dataset.del); reschedule(); render(); }
  }));
  view.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.go; render(true); window.scrollTo(0, 0); }));
  // Profilfoto wählen (Heute-Kopf oder Einstellungen)
  for (const id of ['#photo', '#photo2']) {
    const inp = view.querySelector(id);
    if (inp) inp.addEventListener('change', async () => {
      if (!inp.files[0]) return;
      try { store.setSettings({ photo: await toAvatar(inp.files[0]) }); render(); }
      catch { alert('Das Foto konnte nicht geladen werden.'); }
    });
  }
  const rm = view.querySelector('#rmphoto');
  if (rm) rm.addEventListener('click', () => { store.setSettings({ photo: '' }); render(); });
  // Eintrag bearbeiten (Antippen in der Zeitleiste oder im Terminblock)
  view.querySelectorAll('[data-edit]').forEach((el) => el.addEventListener('click', () => {
    const e = store.listEntries({}).find((x) => x.id === el.dataset.edit);
    if (e) openForm(e.type, e);
  }));
  // Trends: Messwert und Zeitraum wählen
  view.querySelectorAll('[data-metric]').forEach((b) => b.addEventListener('click', () => { trendMetric = b.dataset.metric; render(); }));
  view.querySelectorAll('[data-days]').forEach((b) => b.addEventListener('click', () => { trendDays = Number(b.dataset.days); render(); }));
  // Übergabe an Betreuer
  const ho = view.querySelector('#handover');
  if (ho) ho.addEventListener('click', () => {
    const text = handover(store);
    dlg.innerHTML = `<form method="dialog"><h2>Übergabe</h2><pre style="white-space:pre-wrap;font:inherit;margin:0">${esc(text)}</pre>
      <div class="row"><button class="btn ghost" value="cancel">Schließen</button><button class="btn" id="share" value="x">Teilen</button></div></form>`;
    dlg.querySelector('#share').addEventListener('click', async (ev) => {
      ev.preventDefault();
      const P = window.Capacitor?.Plugins;
      try {
        if (P?.Share) await P.Share.share({ title: 'Übergabe Lio', text });
        else if (navigator.share) await navigator.share({ title: 'Übergabe Lio', text });
        else { await navigator.clipboard.writeText(text); alert('Text kopiert.'); }
      } catch { /* abgebrochen */ }
    });
    dlg.showModal();
  });
  const pdf = view.querySelector('#pdf');
  if (pdf) pdf.addEventListener('click', async () => {
    const { exportDoctorPdf } = await import('./pdf.js');
    await exportDoctorPdf(store, addDays(todayStr(), -6), todayStr());
  });

  // Einstellungen: Mahlzeiten-Liste und Medikamente
  const addPreset = view.querySelector('#addpreset');
  if (addPreset) {
    addPreset.addEventListener('click', () => {
      const v = view.querySelector('#np').value.trim();
      if (!v) return;
      store.setSettings({ presets: [...store.getSettings().presets, v] });
      render();
    });
    view.querySelectorAll('[data-delpreset]').forEach((b) => b.addEventListener('click', () => {
      store.setSettings({ presets: store.getSettings().presets.filter((_, i) => i !== Number(b.dataset.delpreset)) });
      render();
    }));
    view.querySelector('#addmed').addEventListener('click', () => {
      const name = view.querySelector('#mn').value.trim();
      if (!name) return;
      const med = { name, dose: view.querySelector('#md').value.trim(), time: view.querySelector('#mt').value || '08:00' };
      store.setSettings({ meds: [...store.getSettings().meds, med] });
      reschedule();
      render();
    });
    view.querySelectorAll('[data-delmed]').forEach((b) => b.addEventListener('click', () => {
      store.setSettings({ meds: store.getSettings().meds.filter((_, i) => i !== Number(b.dataset.delmed)) });
      reschedule();
      render();
    }));
  }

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
        drinkGoal: Number(set.querySelector('#s_goal').value) || 0,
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

document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(true); window.scrollTo(0, 0); }));
render(true);
askPermission().then(reschedule).catch(() => {});
