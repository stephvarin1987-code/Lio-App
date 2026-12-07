// icons.js — petites icônes SVG (contour) pour le dashboard et les boutons
const S = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICONS = {
  meal: S('<path d="M10 2.5h4v3h-4z"/><path d="M8.5 5.5h7l1 3.5v10a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V9z"/><path d="M8 12.5h3M8 16h3"/>'),
  drink: S('<path d="M6 4h12l-1.5 16h-9z"/><path d="M7.2 9.5h9.6"/>'),
  diaper: S('<path d="M3 6.5h18v4.5c0 4-3 7-6.5 7L12 15l-2.5 3C6 18 3 15 3 11z"/>'),
  sleep: S('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  seizure: S('<path d="M13 2.5 5 14h6l-1 7.5L19 10h-6z"/>'),
  bath: S('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2 2.5"/>'),
  med: S('<g transform="rotate(-40 12 12)"><rect x="2.5" y="8" width="19" height="8" rx="4"/><path d="M12 8v8"/></g>'),
  vitals: S('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 10a4.5 4 0 0 1 8 0"/><path d="m12 10 1.8-2.2"/>'),
  mood: S('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4 4 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>'),
  appt: S('<rect x="3.5" y="5" width="17" height="15" rx="3.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>'),
  next: S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
};
