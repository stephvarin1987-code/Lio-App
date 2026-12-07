// store.js — stockage local des einträge de Lio (aucune donnée en ligne)
const KEY = 'lio.data.v1';

// Réglages par défaut (modifiables dans l'app)
export const DEFAULT_SETTINGS = {
  mealTimes: ['08:00', '11:00', '14:00', '17:00', '20:00'],
  diaperHours: 3,      // rappel si pas de couche notée depuis N heures
  bathDays: 3,         // rappel bain tous les N jours
  bedtime: '20:30',
  wakeup: '07:00',
  remindersOn: true,
  presets: [],         // repas types (noms) utilisables dans le formulaire Mahlzeit
  meds: [],            // médicaments [{name, dose, time}]
  photo: '',           // photo de profil de Lio (data URL JPEG 320 px)
  drinkGoal: 0,        // objectif de liquides par jour en ml (0 = aucun)
};

// Crée un store au-dessus d'un adaptateur {getItem,setItem} (localStorage en prod)
export function createStore(storage) {
  const load = () => {
    try { return JSON.parse(storage.getItem(KEY)) || { entries: [], settings: {} }; }
    catch { return { entries: [], settings: {} }; }
  };
  const save = (d) => storage.setItem(KEY, JSON.stringify(d));
  const day = (ts) => String(ts).slice(0, 10); // 'YYYY-MM-DD' (heure locale saisie)

  return {
    addEntry(type, data = {}) {
      const d = load();
      const e = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        type,
        ...data,
        ts: data.ts || localIso(new Date()),
      };
      d.entries.push(e);
      save(d);
      return e;
    },
    listEntries({ from, to, type } = {}) {
      return load().entries
        .filter(e => (!type || e.type === type)
          && (!from || day(e.ts) >= from)
          && (!to || day(e.ts) <= to))
        .sort((a, b) => a.ts.localeCompare(b.ts));
    },
    // Remplace le contenu d'une entrée (id et type conservés)
    updateEntry(id, data) {
      const d = load();
      const i = d.entries.findIndex(e => e.id === id);
      if (i < 0) throw new Error('Eintrag nicht gefunden');
      d.entries[i] = { id, type: d.entries[i].type, ...data };
      save(d);
    },
    deleteEntry(id) {
      const d = load();
      d.entries = d.entries.filter(e => e.id !== id);
      save(d);
    },
    exportJson() { return JSON.stringify(load(), null, 2); },
    importJson(str) {
      let o;
      try { o = JSON.parse(str); } catch { throw new Error('Ungültige Datei'); }
      if (!o || !Array.isArray(o.entries)) throw new Error('Ungültige Datei');
      save({ entries: o.entries, settings: o.settings || {} });
    },
    getSettings() { return { ...DEFAULT_SETTINGS, ...load().settings }; },
    setSettings(obj) { const d = load(); d.settings = { ...d.settings, ...obj }; save(d); },
  };
}

// Date → 'YYYY-MM-DDTHH:MM:SS' en heure locale (pas d'UTC pour éviter les décalages de jour)
export function localIso(dt) {
  const p = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}T${p(dt.getHours())}:${p(dt.getMinutes())}:${p(dt.getSeconds())}`;
}
