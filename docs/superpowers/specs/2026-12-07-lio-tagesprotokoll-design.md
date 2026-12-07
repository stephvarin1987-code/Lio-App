# Lio Tagesprotokoll — Design (approuvé le 2026-12-07)

## Intention
Suivre la journée de Lio (enfant en situation de handicap, alimenté par sonde/PEG) : repas, couches, sommeil, crampes, bains. Rappels et rapports générés par l'app. Première version : une seule personne, données 100 % locales.

## Objectifs
- Saisie rapide en un clic (boutons) + note libre
- Rappels : repas, couche, bain (tous les 3 jours, réglable), coucher, réveil
- Rapports : résumé du jour, rapport hebdo, PDF pour médecin (allemand)
- APK Android téléchargeable depuis un dépôt GitHub privé (comme Stundenzettel / Fitness)

## Non-objectifs
- Pas de synchro, pas de multi-utilisateur, pas de serveur, pas de compte

## Anti-objectifs
- Aucune donnée de santé en ligne ; aucune saisie lourde (trop de champs obligatoires)

## Approches
1. PWA + APK Capacitor (retenue) : notifications locales fiables hors ligne, même méthode que les autres apps.
2. PWA seule : rappels peu fiables sur Android.
3. Natif Kotlin : trop lourd.

## Décisions
- Langue de l'app : allemand. Design inspiré de l'image fournie (cartes en verre bleu-gris, tuiles colorées, navigation basse sur mobile)
- Écrans : Heute, Schnell-Eintrag, Mahlzeit (+ nächste Mahlzeit), Berichte, Erinnerungen
- Mahlzeit : Uhrzeit, Was bekam er, Menge (ml), Schnelligkeit, Rückfluss, Verträglichkeit, Sättigung 1-5, Notiz ; prochain repas : Inhalt + Menge, « gerichtet » oui/non
- Windel : Stuhlgang / Pipi / frische Windel ; Schlaf : Schlafenszeit, Aufwachzeit, Qualität ; Krampf : Dauer, Intensität, Auslöser, Notiz ; Bad : date du dernier
- Stockage : localStorage/IndexedDB ; export/import JSON en secours
- Build : GitHub Actions, dépôt privé, APK en release

## À la charge du constructeur
Détails visuels, textes allemands, libellés, graphiques, mise en page du PDF.
