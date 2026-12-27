# WATER WORLD – Online-Multiplayer

Spiel und Server in einem: Render liefert das Spiel aus und verbindet die Spieler.

## Dateien (alle in die oberste Ebene des GitHub-Repositorys)
| Datei | Aufgabe |
|---|---|
| server.js | Webseite + WebSocket-Server |
| package.json | Abhängigkeit (ws) und Startbefehl |
| multiplayer.js | Ergänzt den Multiplayer beim Ausliefern |
| water-parkour-upgraded.html | Dein Spiel, unverändert |
| README.md | Diese Anleitung |

## Veröffentlichen (iPad, Safari)

### 1. GitHub
1. Auf github.com ein kostenloses Konto anlegen.
2. Oben rechts auf "+" > "New repository". Name: water-world. Haken bei "Add a README" setzen > "Create repository".
3. "Add file" > "Upload files" > "choose your files". In der Dateien-App alle fünf Dateien auswählen.
4. "Commit changes" antippen. Die README wird dabei durch diese ersetzt.

Die Dateinamen müssen genau stimmen (nicht "server 2.js" oder "multiplayer 2.js").

### 2. Render
1. Auf render.com mit "GitHub" anmelden und den Zugriff auf das Repository erlauben.
2. "New" > "Web Service" > Repository water-world auswählen.
3. Einstellungen:
   - Language: Node
   - Branch: main
   - Region: Frankfurt
   - Build Command: npm install
   - Start Command: npm start
   - Instance Type: Free
4. "Deploy Web Service" antippen und warten, bis "Live" erscheint.

PORT nicht selbst eintragen: Render setzt ihn automatisch, server.js liest ihn.

### 3. Spielen
Den Link (z. B. https://water-world.onrender.com) öffnen und an Freunde schicken.
Namen eintragen, "Level-Auswahl", gleiches Level wählen.
Tipp: Im iPad-Safari "Teilen" > "Zum Home-Bildschirm".

## Prüfen
https://DEIN-NAME.onrender.com/health zeigt {"ok":true,"players":0}

## Ändern
Datei in GitHub erneut hochladen und "Commit changes". Render veröffentlicht neu.

## Gut zu wissen
- Gratis-Server schlafen nach 15 Minuten ohne Verkehr ein. Der erste Aufruf dauert dann etwa 1 Minute.
- Man sieht Spieler im selben Level. Münzen, Checkpoints und Zeiten hat jeder für sich.
- Spieler stoßen nicht zusammen.
- Drehende Balken und bewegte Plattformen laufen auf jedem Gerät nach eigener Uhr.
  Wer darauf steht, wird trotzdem richtig auf der Plattform angezeigt.
- Höchstens 40 Spieler gleichzeitig (MAX_PLAYERS in server.js).
- Es gibt keine Konten, kein Passwort und keinen Schummelschutz: Jeder mit dem Link kann mitspielen.
  Den Link nur an Leute weitergeben, die du kennst.

## Fehlersuche
| Problem | Lösung |
|---|---|
| "Offline" im Menü | Spiel über den Render-Link öffnen, nicht die Datei direkt |
| Build schlägt fehl | Liegen alle Dateien in der obersten Ebene? Namen prüfen |
| "Verbinde …" bleibt | Eine Minute warten, Seite neu laden, Render "Logs" ansehen |
| Andere nicht sichtbar | Beide im selben Level? |

## Lokal testen (am Computer, optional)
    npm install
    npm start
Danach http://localhost:3000 öffnen.
