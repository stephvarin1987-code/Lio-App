# Lio Tagesprotokoll Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Une app Android (APK) en allemand pour suivre la journée de Lio, avec rappels locaux et rapports.

**Architecture:** App web statique (HTML/CSS/JS vanilla, sans framework) dans `www/`, données dans localStorage via un module `store.js`, emballée par Capacitor (plugin `@capacitor/local-notifications`), APK compilé par GitHub Actions et publié en release d'un dépôt privé.

**Tech Stack:** HTML/CSS/JS vanilla, Capacitor 6, jsPDF (PDF), Node test runner (`node --test`) pour la logique pure.

**Spec:** `docs/superpowers/specs/2026-12-07-lio-tagesprotokoll-design.md`

## Global Constraints

- Langue de l'interface : allemand
- Données 100 % locales, aucune requête réseau (jsPDF embarqué dans `www/vendor/`)
- Pas de framework, code commenté, lisible
- Style : cartes en verre bleu-gris, tuiles colorées, navigation basse (inspiré de l'image fournie)
- Bain : rappel par défaut tous les 3 Tage, réglable
- Dépôt GitHub privé

## Review Focus

- Entrée à minuit / heure à cheval sur deux jours : classée au jour de l'heure de début
- Nuit qui passe minuit : Schlaf compté sur le jour du réveil
- Aucun repas saisi : rapport sans division par zéro, texte « keine Einträge »
- Notifications à l'heure passée : replanifiées au lendemain, pas déclenchées en rafale
- Import JSON invalide : refusé sans écraser les données

---

### Task 1: Modèle de données et stockage (`www/js/store.js`)

**Files:** Create `www/js/store.js`, `test/store.test.js`

**Interfaces:**
- Produces: `addEntry(type, data) -> Entry`, `listEntries({from, to, type}) -> Entry[]`, `deleteEntry(id)`, `exportJson() -> string`, `importJson(str) -> void` (lève si invalide), `getSettings()/setSettings(obj)`. Types : `meal`, `diaper`, `sleep`, `seizure`, `bath`, `nextmeal`. `Entry = {id, type, ts (ISO), ...data}`.

- [ ] **Step 1:** Tests : `addEntry` puis `listEntries` renvoie l'entrée ; filtre par jour ; `importJson("pas du json")` lève et ne modifie pas les données.
- [ ] **Step 2:** `node --test test/` → FAIL.
- [ ] **Step 3:** Implémenter avec un adaptateur de stockage injectable (localStorage en prod, objet en mémoire en test).
- [ ] **Step 4:** `node --test test/` → PASS.
- [ ] **Step 5:** Commit `feat: store`

### Task 2: Statistiques et rapports (`www/js/report.js`)

**Files:** Create `www/js/report.js`, `test/report.test.js`

**Interfaces:**
- Consumes: `listEntries`
- Produces: `dayReport(date) -> {meals, totalMl, diapers:{stool,urine}, sleep:{start,end,quality}, seizures, lastBath, text}` ; `weekReport(endDate) -> {days: dayReport[], avgMl, seizureCount, flags: string[]}` ; textes en allemand.

- [ ] **Step 1:** Tests : somme des ml sur 3 repas, jour vide → `meals=0` et `text` contient « keine Einträge », nuit passant minuit rattachée au jour du réveil, repas à 23:59 / 00:01 sur deux jours distincts.
- [ ] **Step 2:** Lancer → FAIL. **Step 3:** Implémenter. **Step 4:** PASS. **Step 5:** Commit.

### Task 3: Rappels (`www/js/reminders.js`)

**Files:** Create `www/js/reminders.js`, `test/reminders.test.js`

**Interfaces:**
- Produces: `computeSchedule(settings, entries, now) -> {id, at: Date, title, body}[]` (pur, testable) ; `applySchedule(list)` (annule et replanifie via `LocalNotifications`).
- Règles : repas aux horaires des réglages ; Windel si aucune couche depuis N h (défaut 3) ; Bad si dernier bain > 3 Tage (réglable) ; Schlafenszeit / Aufwachzeit aux horaires des réglages. Heure passée → lendemain.

- [ ] **Step 1:** Tests : repas de 12:00 avec `now`=13:00 → programmé demain 12:00 ; bain il y a 4 jours → rappel immédiat+5 min ; bain il y a 1 jour → pas de rappel bain.
- [ ] **Step 2–5:** FAIL → implémenter → PASS → commit.

### Task 4: Interface (`www/index.html`, `css/app.css`, `js/ui.js`)

**Files:** Create `www/index.html`, `www/css/app.css`, `www/js/ui.js`, `www/js/i18n.js` (libellés DE)

- Écrans : Heute (tuiles + timeline du jour), Schnell-Eintrag (boutons), formulaire Mahlzeit (Uhrzeit, Was bekam er, Menge ml, Schnelligkeit, Rückfluss, Verträglichkeit, Sättigung 1-5, Notiz) avec bloc « Nächste Mahlzeit » (Inhalt, Menge, gerichtet ja/nein), Windel, Schlaf, Krampf (Dauer, Intensität, Auslöser, Notiz), Bad, Berichte, Erinnerungen/Einstellungen (horaires, intervalles, export/import JSON).
- Navigation basse à 4 onglets : Heute, Eintrag, Berichte, Einstellungen.

- [ ] **Step 1:** Maquette statique de Heute avec les données de test, vérifiée dans le navigateur (capture à 390 px de large).
- [ ] **Step 2:** Brancher les formulaires sur `store.js` ; chaque saisie apparaît dans la timeline.
- [ ] **Step 3:** Vérifier le flux complet : un repas, une couche, un sommeil, une crampe → Heute affiche les bons totaux.
- [ ] **Step 4:** Commit.

### Task 5: PDF médecin (`www/js/pdf.js`)

**Files:** Create `www/js/pdf.js`, `www/vendor/jspdf.umd.min.js`

**Interfaces:** Consumes `weekReport`. Produces `exportDoctorPdf(from, to) -> Blob` (tableau jour par jour en allemand : Mahlzeiten/ml, Stuhlgang/Pipi, Schlaf, Krampf, Bad).

- [ ] Vérifier : PDF de 7 jours généré, ouvert, texte lisible, semaine vide sans erreur. Commit.

### Task 6: Capacitor, APK et dépôt

**Files:** Create `package.json`, `capacitor.config.json`, `.github/workflows/build-apk.yml`, `README.md`

- [ ] **Step 1:** Capacitor Android, plugin local-notifications, demande de permission au premier lancement (Android 13+ et alarmes exactes).
- [ ] **Step 2:** Workflow : build debug-signé de l'APK, upload en release.
- [ ] **Step 3:** Créer le dépôt GitHub **privé**, pousser, lancer le workflow, donner l'URL complète de la release.
- [ ] **Step 4:** Vérifier que l'APK est bien présent dans la release.

---
**Auto-revue :** tous les points du design sont couverts (saisie, rappels, rapports, PDF, APK, dépôt privé). Interfaces cohérentes entre tâches (`listEntries` → `report` → `pdf`). Le test sur un vrai téléphone (notifications) reste à faire par toi à l'installation.
