// pdf.js — Arztbericht als PDF (Deutsch), offline über jsPDF (www/vendor)
import { weekReport, addDays } from './report.js';

// Lädt jsPDF einmalig als Skript (liegt lokal im App-Paket)
function loadJsPdf() {
  if (window.jspdf) return Promise.resolve(window.jspdf);
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'vendor/jspdf.umd.min.js';
    s.onload = () => ok(window.jspdf);
    s.onerror = () => fail(new Error('PDF-Bibliothek nicht gefunden'));
    document.head.appendChild(s);
  });
}

const fmt = (d) => d.split('-').reverse().join('.');

// Baut das PDF-Dokument für from..to (max. 7 Tage, endet bei `to`)
export async function buildDoctorPdf(store, from, to) {
  const { jsPDF } = await loadJsPdf();
  const w = weekReport(store, to);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 18;
  doc.setFontSize(18); doc.text('Tagesprotokoll – Lio', 14, y); y += 8;
  doc.setFontSize(10); doc.text(`Zeitraum: ${fmt(from)} bis ${fmt(to)}`, 14, y); y += 8;

  const cols = [14, 36, 58, 84, 110, 142, 166];
  doc.setFont(undefined, 'bold');
  ['Datum', 'Mahlzeiten', 'Sonde (ml)', 'Trinken (ml)', 'Stuhl / Pipi', 'Schlaf (1-5)', 'Krämpfe'].forEach((h, i) => doc.text(h, cols[i], y));
  doc.setFont(undefined, 'normal'); y += 2; doc.line(14, y, 196, y); y += 6;

  for (const d of w.days) {
    [fmt(d.date), String(d.meals), String(d.totalMl), String(d.drinkMl), `${d.diapers.stool} / ${d.diapers.urine}`,
      d.sleep ? String(d.sleep.quality ?? '–') : '–', String(d.seizures)]
      .forEach((t, i) => doc.text(t, cols[i], y));
    y += 7;
  }
  y += 4;
  doc.setFont(undefined, 'bold'); doc.text(`Durchschnitt Flüssigkeit gesamt: ${w.avgFluid} ml/Tag`, 14, y); y += 7;
  doc.setFont(undefined, 'normal');
  if (w.flags.length) { doc.text('Auffälligkeiten:', 14, y); y += 6; w.flags.forEach((f) => { doc.text('- ' + f, 18, y); y += 6; }); }
  else doc.text('Keine Auffälligkeiten erfasst.', 14, y);

  // Krampf-Details (wichtig für den Arzt)
  const sz = store.listEntries({ from, to, type: 'seizure' });
  if (sz.length) {
    y += 10; doc.setFont(undefined, 'bold'); doc.text('Krampf-Episoden', 14, y); y += 6; doc.setFont(undefined, 'normal');
    sz.forEach((e) => {
      if (y > 275) { doc.addPage(); y = 18; }
      doc.text(`${fmt(e.ts.slice(0, 10))} ${e.ts.slice(11, 16)} – ${e.minutes || '?'} Min, Stärke ${e.intensity ?? '–'}/5${e.trigger ? ', ' + e.trigger : ''}`, 14, y); y += 6;
    });
  }
  return doc;
}

// Exportiert: in der App über Teilen-Dialog, im Browser als Download
export async function exportDoctorPdf(store, from, to) {
  const doc = await buildDoctorPdf(store, from, to);
  const name = `lio-arztbericht-${to}.pdf`;
  const P = window.Capacitor?.Plugins;
  if (P?.Filesystem && P?.Share) {
    const data = doc.output('datauristring').split(',')[1];
    const res = await P.Filesystem.writeFile({ path: name, data, directory: 'CACHE' });
    await P.Share.share({ title: 'Arztbericht Lio', url: res.uri });
    return;
  }
  doc.save(name);
}
