// icons.js — icônes « pâte à modeler » : formes blanches épaisses et arrondies,
// détails gravés dans la couleur foncée du badge (--acc-d)
const M = 'fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"'; // forme pleine
const D = 'fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--acc-d)"'; // détail gravé
const S = (inner) => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">${inner}</svg>`;

export const ICONS = {
  meal: S(`<rect x="9.5" y="2.5" width="5" height="3.5" rx="1.5" ${M}/><path d="M8 7.5h8l.8 2.5v8.5a2.5 2.5 0 0 1-2.5 2.5H9.7a2.5 2.5 0 0 1-2.5-2.5V10z" ${M}/><path d="M9.5 13h2.5M9.5 16.5h2.5" ${D}/>`),
  drink: S(`<path d="M6.5 4.5h11l-1.4 14.5a2 2 0 0 1-2 1.8h-4.2a2 2 0 0 1-2-1.8z" ${M}/><path d="M7.8 10h8.4" ${D}/>`),
  diaper: S(`<path d="M3.5 7h17v4c0 3.8-2.8 6.6-6 6.6l-2.5-3-2.5 3c-3.2 0-6-2.8-6-6.6z" ${M}/><path d="M7 7v3M17 7v3" ${D}/>`),
  sleep: S(`<path d="M19.5 14.2A7.6 7.6 0 1 1 9.8 4.6a6.2 6.2 0 0 0 9.7 9.6z" ${M}/><path d="M14.5 6.5h.01" ${D}/>`),
  seizure: S(`<path d="M13 3 6 13.5h5.2L10.5 21 18 10.5h-5.4z" ${M}/>`),
  bath: S(`<path d="M12 3.5s5.8 6 5.8 10.2a5.8 5.8 0 0 1-11.6 0C6.2 9.5 12 3.5 12 3.5z" ${M}/><path d="M9.5 14a2.6 2.6 0 0 0 2 2.6" ${D}/>`),
  med: S(`<g transform="rotate(-40 12 12)"><rect x="3" y="8" width="18" height="8" rx="4" ${M}/><path d="M12 8.5v7" ${D}/></g>`),
  vitals: S(`<rect x="4" y="4" width="16" height="16" rx="5" ${M}/><path d="M8 10.5a4.6 4.2 0 0 1 8 0" ${D}/><path d="m12 10.5 1.6-2" ${D}/>`),
  mood: S(`<circle cx="12" cy="12" r="8.5" ${M}/><path d="M8.7 14a3.6 3.6 0 0 0 6.6 0" ${D}/><path d="M9.2 9.7h.01M14.8 9.7h.01" ${D}/>`),
  appt: S(`<rect x="4" y="5.5" width="16" height="14.5" rx="4" ${M}/><path d="M8.5 3.5v3M15.5 3.5v3M4 10.5h16" ${D}/>`),
  next: S(`<circle cx="12" cy="12" r="8.5" ${M}/><path d="M12 7.5v4.8l3 1.8" ${D}/>`),
};

// Badge d'argile autour d'une icône (couleurs définies par la classe de la tuile)
export const badge = (name) => `<span class="clay">${ICONS[name]}</span>`;
