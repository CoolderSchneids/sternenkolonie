# Sternenkolonie

Incremental Idle Game mit Weltraum-Kolonie. Ohne Werbung, ohne Server, ohne Fremdbibliotheken.

## Auf GitHub Pages veröffentlichen
1. Auf github.com ein neues **öffentliches** Repository anlegen, z. B. `sternenkolonie`.
2. „Add file“ → „Upload files“: alle Dateien aus diesem Ordner hochladen (direkt ins Hauptverzeichnis), dann „Commit changes“.
3. „Settings“ → „Pages“ → Source „Deploy from a branch“, Branch `main`, Ordner `/ (root)`, speichern.
4. Nach ein paar Minuten läuft das Spiel unter `https://DEIN-NAME.github.io/sternenkolonie/`.

## Aufs Handy
Die Adresse einmal **mit Internet** öffnen, dann:
- Android (Chrome): Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“
- iPhone (Safari): Teilen → „Zum Home-Bildschirm“

Danach einmal über das neue Symbol starten. Ab dann läuft es auch ohne Netz.

## Spielregeln
- Geöffnete App: volles Tempo, Tippen, seltene Signale (alle 4–8 Minuten).
- Geschlossene App: 25 % Tempo, höchstens 12 Stunden (durch Forschung und Artefakte bis 40 % und 18 Stunden).
- Neustart ab 5 Sternenkernen.

## Anpassen
- `logic.js`: Preise, Gebäude, Forschung, Balance
- `ui.js` / `style.css`: Darstellung
- Nach Änderungen an Dateinamen die Liste in `sw.js` anpassen.
