// reminders.js — calcul (pur) et planification des rappels locaux

const MIN = 60 * 1000;

// Prochaine occurrence d'une heure 'HH:MM' strictement après `now`
function nextAt(hhmm, now) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  if (d <= now) d.setDate(d.getDate() + 1); // heure passée → demain (pas de rafale)
  return d;
}

const last = (entries, type) =>
  entries.filter(e => e.type === type).map(e => new Date(e.ts)).sort((a, b) => b - a)[0] || null;

// Retourne [{id, kind, at: Date, title, body}] — uniquement des dates futures
export function computeSchedule(settings, entries, now = new Date()) {
  if (!settings.remindersOn) return [];
  const list = [];

  // Repas : id 100+index
  settings.mealTimes.forEach((t, i) => list.push({
    id: 100 + i, kind: 'meal', at: nextAt(t, now),
    title: 'Mahlzeit', body: 'Zeit für die nächste Mahlzeit von Lio.',
  }));

  // Couche : N heures après la dernière (ou dans 30 min si aucune)
  const lastD = last(entries, 'diaper');
  let dAt = lastD ? new Date(lastD.getTime() + settings.diaperHours * 60 * MIN) : new Date(now.getTime() + 30 * MIN);
  if (dAt <= now) dAt = new Date(now.getTime() + 5 * MIN);
  list.push({ id: 200, kind: 'diaper', at: dAt, title: 'Windel', body: 'Windel prüfen / wechseln.' });

  // Bain : N jours après le dernier ; en retard → dans 5 min
  const lastB = last(entries, 'bath');
  let bAt = lastB ? new Date(lastB.getTime() + settings.bathDays * 24 * 60 * MIN) : null;
  if (bAt) {
    if (bAt <= now) bAt = new Date(now.getTime() + 5 * MIN);
    list.push({ id: 300, kind: 'bath', at: bAt, title: 'Baden', body: `Lio wurde seit ${settings.bathDays} Tagen oder mehr nicht gebadet.` });
  }

  // Médicaments : id 500+index, à l'heure prévue de chacun
  (settings.meds || []).forEach((m, i) => list.push({
    id: 500 + i, kind: 'med', at: nextAt(m.time, now),
    title: 'Medikament', body: `${m.name}${m.dose ? ' – ' + m.dose : ''}`,
  }));

  // Rendez-vous à venir : la veille à 18:00 et 2 h avant (max. 10 rendez-vous)
  entries.filter(e => e.type === 'appt' && new Date(e.ts) > now)
    .sort((a, b) => a.ts.localeCompare(b.ts)).slice(0, 10).forEach((e, i) => {
      const t = new Date(e.ts);
      const eve = new Date(t); eve.setDate(eve.getDate() - 1); eve.setHours(18, 0, 0, 0);
      const before = new Date(t.getTime() - 120 * MIN);
      const hh = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
      if (eve > now) list.push({ id: 600 + i * 2, kind: 'appt', at: eve, title: 'Termin morgen', body: `${e.title || 'Termin'} um ${hh}` });
      if (before > now) list.push({ id: 601 + i * 2, kind: 'appt', at: before, title: 'Termin in 2 Stunden', body: `${e.title || 'Termin'} um ${hh}` });
    });

  // Coucher / réveil
  list.push({ id: 400, kind: 'bedtime', at: nextAt(settings.bedtime, now), title: 'Schlafenszeit', body: 'Abendroutine für Lio starten.' });
  list.push({ id: 401, kind: 'wakeup', at: nextAt(settings.wakeup, now), title: 'Aufwachzeit', body: 'Aufwachzeit und Schlafqualität eintragen.' });

  return list;
}

// Replanifie tout via Capacitor (no-op dans le navigateur)
export async function applySchedule(list) {
  const LN = window.Capacitor?.Plugins?.LocalNotifications;
  if (!LN) return;
  const pending = await LN.getPending();
  if (pending.notifications.length) await LN.cancel({ notifications: pending.notifications });
  if (!list.length) return;
  await LN.schedule({
    notifications: list.map(r => ({
      id: r.id, title: r.title, body: r.body,
      schedule: { at: r.at, allowWhileIdle: true },
    })),
  });
}

export async function askPermission() {
  const LN = window.Capacitor?.Plugins?.LocalNotifications;
  if (LN) await LN.requestPermissions();
}
