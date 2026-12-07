// report.js — rapports du jour et de la semaine (textes en allemand)

// Décale une date 'YYYY-MM-DD' de n jours (calcul en UTC pour éviter l'heure d'été)
export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

// Rapport d'un jour. Le sommeil est rattaché au jour du réveil (champ `end`).
export function dayReport(store, date) {
  const entries = store.listEntries({ from: date, to: date });
  const meals = entries.filter(e => e.type === 'meal');
  const diapers = entries.filter(e => e.type === 'diaper');
  const seizures = entries.filter(e => e.type === 'seizure');
  const drinks = entries.filter(e => e.type === 'drink');
  const meds = entries.filter(e => e.type === 'med');
  const moods = entries.filter(e => e.type === 'mood');
  const vit = entries.filter(e => e.type === 'vitals');
  const baths = store.listEntries({ type: 'bath' }).filter(e => e.ts.slice(0, 10) <= date);

  const sleepEntry = store.listEntries({ type: 'sleep' })
    .find(e => (e.end || e.ts).slice(0, 10) === date) || null;

  const totalMl = meals.reduce((s, e) => s + (Number(e.ml) || 0), 0);
  const drinkMl = drinks.reduce((s, e) => s + (Number(e.ml) || 0), 0);
  const stool = diapers.filter(e => e.stool).length;
  const urine = diapers.filter(e => e.urine).length;
  const lastBath = baths.length ? baths[baths.length - 1].ts.slice(0, 10) : null;

  const r = {
    date,
    meals: meals.length,
    totalMl,
    drinkMl,
    fluidMl: totalMl + drinkMl,
    meds: meds.length,
    mood: moods.length ? Number(moods[moods.length - 1].score) : null,
    vitals: vit.length ? { weight: [...vit].reverse().find(v => v.weight)?.weight ?? null, temp: [...vit].reverse().find(v => v.temp)?.temp ?? null } : null,
    refluxCount: meals.filter(e => e.reflux).length,
    diapers: { stool, urine, total: diapers.length },
    sleep: sleepEntry ? { start: sleepEntry.ts, end: sleepEntry.end || null, quality: sleepEntry.quality ?? null } : null,
    seizures: seizures.length,
    lastBath,
  };
  const real = entries.filter(e => e.type !== 'appt' && e.type !== 'nextmeal');
  r.text = real.length === 0 && !sleepEntry
    ? `${date}: keine Einträge.`
    : [
        `${date}: ${r.meals} Mahlzeiten (${r.totalMl} ml)` + (r.refluxCount ? `, Rückfluss bei ${r.refluxCount}` : ''),
        `Trinken ${drinkMl} ml`,
        `Stuhlgang ${stool}×, Pipi ${urine}×`,
        r.meds ? `Medikamente: ${r.meds}×` : null,
        r.mood !== null ? `Stimmung ${r.mood}/5` : null,
        sleepEntry ? `Schlafqualität ${r.sleep.quality ?? '–'}/5` : 'Schlaf nicht erfasst',
        r.seizures ? `Krampf-Episoden: ${r.seizures}` : 'keine Krämpfe',
        lastBath ? `Zuletzt gebadet: ${lastBath}` : 'Baden noch nicht erfasst',
      ].filter(Boolean).join(' · ');
  return r;
}

// Rapport des 7 jours se terminant à endDate (inclus)
export function weekReport(store, endDate) {
  const days = [];
  for (let i = 6; i >= 0; i--) days.push(dayReport(store, addDays(endDate, -i)));
  const withMeals = days.filter(d => d.meals > 0);
  const avgFluid = Math.round(days.reduce((s, d) => s + d.fluidMl, 0) / 7);
  const avgMl = withMeals.length ? Math.round(days.reduce((s, d) => s + d.totalMl, 0) / 7) : 0;
  const seizureCount = days.reduce((s, d) => s + d.seizures, 0);
  const flags = [];
  if (seizureCount > 0) flags.push(`${seizureCount} Krampf-Episode(n) in 7 Tagen`);
  const refl = days.reduce((s, d) => s + d.refluxCount, 0);
  if (refl >= 3) flags.push(`Rückfluss ${refl}× in 7 Tagen`);
  if (days.some(d => d.sleep && d.sleep.quality !== null && d.sleep.quality <= 2)) flags.push('Schlechte Nächte vorhanden');
  return { days, avgMl, avgFluid, seizureCount, flags };
}

// Prochain repas selon les horaires réglés : {time:'HH:MM', minutes} ou null
export function nextMeal(mealTimes, now = new Date()) {
  if (!mealTimes || !mealTimes.length) return null;
  let best = null;
  for (const t of mealTimes) {
    const [h, m] = t.split(':').map(Number);
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    if (d <= now) d.setDate(d.getDate() + 1);
    const minutes = Math.round((d - now) / 60000);
    if (!best || minutes < best.minutes) best = { time: t, minutes };
  }
  return best;
}

// Courbe de tendance : une valeur par jour (null = pas de donnée) pour fluid | sleep | seizures | weight
export function trend(store, endDate, days, metric) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(endDate, -i);
    const r = dayReport(store, date);
    let value = null;
    if (metric === 'fluid') value = r.fluidMl;
    else if (metric === 'seizures') value = r.seizures;
    else if (metric === 'sleep') value = r.sleep ? r.sleep.quality : null;
    else if (metric === 'weight') value = r.vitals ? r.vitals.weight : null;
    out.push({ date, value });
  }
  return out;
}

// Texte de transmission pour un soignant (à lire ou partager)
export function handover(store, now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
  const hhmm = (ts) => ts.slice(11, 16);
  const r = dayReport(store, date);
  const last = (type) => store.listEntries({ type }).pop();
  const lines = [`Übergabe Lio – ${date.split('-').reverse().join('.')} ${p(now.getHours())}:${p(now.getMinutes())}`];

  const meal = last('meal');
  lines.push(meal
    ? `Letzte Mahlzeit: ${hhmm(meal.ts)} – ${meal.ml || '?'} ml${meal.food ? ' (' + meal.food + ')' : ''}${meal.tolerance ? ', ' + meal.tolerance + ' vertragen' : ''}${meal.reflux === 'Ja' ? ', Rückfluss' : meal.reflux === 'Nein' ? ', kein Rückfluss' : ''}`
    : 'Letzte Mahlzeit: noch keine erfasst');

  const nm = last('nextmeal');
  if (nm) lines.push(`Nächste Mahlzeit: ${nm.food || '–'}${nm.ml ? ', ' + nm.ml + ' ml' : ''}${nm.prepared === 'Ja' ? ' (gerichtet)' : ' (noch nicht gerichtet)'}`);

  const d = last('diaper');
  lines.push(d ? `Letzte Windel: ${hhmm(d.ts)}${d.stool ? ' (Stuhlgang)' : d.urine ? ' (Pipi)' : ''}` : 'Letzte Windel: noch keine erfasst');

  const b = last('bath');
  lines.push(b ? `Zuletzt gebadet: ${b.ts.slice(0, 10).split('-').reverse().join('.')}` : 'Zuletzt gebadet: noch nicht erfasst');

  const sz = store.listEntries({ from: date, to: date, type: 'seizure' }).pop();
  lines.push(sz ? `Letzter Krampf heute: ${hhmm(sz.ts)}, ${sz.minutes || '?'} Min, Stärke ${sz.intensity ?? '–'}/5` : 'Krämpfe heute: keine');

  const meds = store.listEntries({ from: date, to: date, type: 'med' });
  lines.push(`Medikamente heute: ${meds.length ? meds.map(m => `${m.name} ${hhmm(m.ts)}`).join(', ') : 'keine gegeben'}`);

  if (r.sleep) lines.push(`Schlaf letzte Nacht: Qualität ${r.sleep.quality ?? '–'}/5`);
  lines.push(`Heute gesamt: ${r.meals} Mahlzeiten, ${r.totalMl} ml Sonde, ${r.drinkMl} ml Trinken`);
  return lines.join('\n');
}
