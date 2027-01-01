# LateApexRC-Modelle für Godot

Vom Projektordner aus mit den bereits installierten Abhängigkeiten ausführen.

```sh
node tools/godot-export/erzeugen.mjs
```

Vite baut eine lokale Seite. Electron zeichnet die Texturen in einem unsichtbaren Fenster mit einem temporären Profil. Das Ergebnis liegt unter `godot/welt/modelle/`. Es ist rund 190 MB groß und wird nicht eingecheckt, nach dem Klonen also einmal erzeugen. Bei einem Abbruch des Exports bleiben die bisherigen Modelle erhalten.

## Prüfen

```sh
node_modules/.bin/tsc -p tools/godot-export
node --test tools/godot-export/test.mjs
node tools/godot-export/erzeugen.mjs --nur-bauen
GODOT="$(command -v godot)" node tools/godot-export/erzeugen.mjs --pruefen
```

Die ersten drei Befehle brauchen kein Electron. Der Node-Test baut die Originalgeometrie mit einem Ersatz für die Zeichenfläche auf. Er prüft die Struktur und packt die Pylone als GLB im Speicher. `--nur-bauen` prüft den Bau der Exportseite.

`--pruefen` braucht den Pfad zu Godot 4.8 in `GODOT`. Es startet zwei getrennte Exporte und vergleicht alle Ausgabedateien byteweise. Danach importiert und prüft `tools/godot/pruefen.sh` das Projekt. Zuletzt lädt `godot/tests/modell_export.gd` alle Szenen mit ihren JSON-Dateien, prüft die importierten Netze und meldet die Ladezeiten. Die Zeiten enthalten das Instanziieren, ohne Import oder Aufbau der MultiMeshes.

## Dateien

Zu jeder glTF-Datei im Binärformat `.glb` gehört eine gleichnamige `.json`, bei vielfach gesetzten Teilen auch eine `.bin` mit den Zahlen dazu. Welten mit Beschriftung haben außerdem `<name>-schilder.json`: je Sprache außer Deutsch die Bilder der Schilder als PNG in Base64, geordnet nach Materialname.

- `auto-<CarId>` hat die Knoten `karosserie`, `lenk0/1` und `dreh0…3` (vorne links, vorne rechts, hinten links, hinten rechts). Das Bremslicht der Straßenautos heißt als Material `bremslicht`. Buggys und Van haben `fahrwerk` und `schatten`, Buggys zusätzlich `nabe2/3`. Der Van hat `hinterachse`, `arm0/1` und `feder0…3`. Die Anlenkpunkte stehen in `struts`.
- `welt-<TrackId>` enthält die volle Fahrhilfe in der Gruppe `hilfen`. Für die statische Ansicht gilt das erste Rennfahrzeug der Strecke (`car`) ohne EPA. Die Beschriftungen verwenden die Startsprache des Originals (Deutsch). `light` und `shadows` kommen aus der Welt.
- `welt-lot` ist der Parkplatz ohne Übung. Die bewegliche `pylone` steht einzeln am Ursprung. Fahrspuren entstehen erst beim Fahren.
- `materials` ordnet die Zusatzwerte den Materialnamen in der jeweiligen GLB zu. Dazu gehören Bodenart und Shaderparameter (`surface`, `options`), Pflanzenwind (`sway`, `tall`), Fahnen (`flag`), Klarlack, Relief aus der Farbkarte (`bumpScale`), Rückseiten und Reihenfolge transparenter Flächen. Bodenfotos und Himmel liegen separat daneben. Die Lehmkachel steckt im Modell.
- `silent` nennt die Netze ohne Schattenwurf. Für jede Gruppe in `instances` dient der Knoten mit dem angegebenen Namen als Netzvorlage. Die Vorlage ausblenden und aus der `.bin` ab Zahl `from` `count` Kommazahlen mit 32 Bit als MultiMesh-Puffer in Weltkoordinaten verwenden. Pro Instanz stehen dort drei Matrixzeilen mit je vier Werten, bei `color` zusätzlich RGBA. `shadow` gibt den Schattenwurf an.

Besonderheit aus `ground.ts` und `photos.ts` im Original

Parkplatzasphalt (3 m) und Kies (2,6 m) teilen sich die Fotos `lot`. Beim ersten Aufbau jedes der beiden Materialien setzt das Original die Wiederholung der gemeinsamen Texturen auf `1 / options.size`. Die zuletzt gesetzte Größe gilt danach für beide. `repeat` enthält den tatsächlichen Wert beim Export der jeweiligen Szene. Der Parkplatz kommt nach Club und Lehm und hat deshalb eine Kachelgröße von 2,6 m.
