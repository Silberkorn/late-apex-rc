# LateApexRC

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.png">
  <img src="docs/images/logo.png" alt="LateApexRC" width="460">
</picture>

**Deutsch** · [English](README.md)

> **Public Beta:** LateApexRC funktioniert, ist aber noch jung. Rechne mit Ecken und Kanten und mit Änderungen, und [sag gern Bescheid](https://github.com/Silberkorn/late-apex-rc/issues), was dir auffällt.

Ein Fahrtrainer für RC-Autos im Maßstab 1:10, Onroad-Autos, Buggys und Monster-Van. Du lenkst mit deiner eigenen RC-Fernsteuerung am USB-Anschluss und stehst dort, wo du auch an der Strecke stehst: auf dem Fahrerstand.

![Geführte Runde auf der Clubstrecke, gesehen vom Fahrerstand](docs/images/de/race-club.jpg)

| | |
|---|---|
| ![Die Lehmstrecke mit Sprüngen und Brücke](docs/images/de/race-clay.jpg) | ![Die Sporthalle mit Holzrampen](docs/images/de/race-arena.jpg) |
| ![Der Hangar mit der roten Doppelwelle](docs/images/de/race-hangar.jpg) | ![Die Teppichstrecke in der Halle](docs/images/de/race-hall.jpg) |
| ![Auto wählen](docs/images/de/choose-car.jpg) | ![Strecke wählen](docs/images/de/choose-track.jpg) |

- **Freies Fahren:** neun Pylonen-Übungen auf dem Parkplatz: sechs fürs rechtzeitige Zurücklenken, ein Oval und ein kleiner Rundkurs ohne Ende und Bremsen in eine Box. Dazu Fahren ohne Übung: auf dem Parkplatz oder auf einer der sechs Strecken, mit einem Auto deiner Wahl.
- **Rennstrecke:** Bremspunkte und Kurven auf sechs Strecken. Fahr auf Asphalt, Teppich oder Lehm mit Sprüngen und Brücke. In der Sporthalle warten Holzrampen, im Hangar eine rote Doppelwelle. Beide haben eine Steilwand. Bei Teppich-Offroad fährst du über einen Tisch und unter ihm hindurch. Erst geführt, dann nur mit Bremstafeln, dann frei. Ganze Runden oder eine Kurve einzeln.
- **Autos:** ein Cup-Coupé und ein schneller Prototyp für Asphalt und Teppich, zwei Geländebuggys für die vier Geländestrecken und ein Monster-Van, der überall fährt, beim Gasgeben steigt und umkippen kann.
- **Streckenposten:** Die Leertaste stellt das Auto jederzeit dort auf die Strecke zurück, wo es gefahren oder abgeflogen ist. Nach einem Unfall geht das auch mit einem Knopf am Sender.
- **Deine Fernsteuerung:** jede, die sich am USB-Anschluss als Gamecontroller meldet. [Welche gehen?](docs/fernsteuerungen.md) Bitte [melde uns deine](https://github.com/Silberkorn/late-apex-rc/issues/new?template=test-report.yml). Expo für die Lenkung und EPA für Lenkung, Gas und Bremse stellst du in der App ein.
- **Fahrer:** Jeder hat eigene Sterne, Bestzeiten und Einstellungen. Expo und EPA lassen sich je Auto speichern.
- **Sprachen:** Deutsch, Englisch, Französisch und Spanisch, für Texte und Ansagen. Französisch und Spanisch hat noch niemand mit dieser Muttersprache gegengelesen.

**[Anleitung mit Screenshots](docs/anleitung.md)** · **[Downloads](https://github.com/Silberkorn/late-apex-rc/releases)** · **[Mitmachen, auch mit KI-Agents (Englisch)](CONTRIBUTING.md)**

## Warum es das gibt

Ich wollte etwas, womit mein 8-jähriger Sohn üben kann und womit ich selbst gezielt Bremspunkte und Kurven trainieren kann. In VRC Pro und ähnlichen Simulatoren hatte ich das nicht gefunden.

LateApexRC soll VRC Pro oder andere Simulatoren nicht ersetzen. Es ist eine kleine Übungshilfe, die daneben steht.

## Installieren

Lade die Datei für dein System von der [Release-Seite](https://github.com/Silberkorn/late-apex-rc/releases):

| System | Datei |
|---|---|
| Mac mit Apple- oder Intel-Chip | `…-mac.zip` |
| Windows | `…-windows.zip` |
| Linux | `…-linux.tar.gz` |

Auspacken und im Ordner LateApexRC öffnen. Installieren musst du nichts.

Das ist eine Public Beta. Seit 0.2.4 läuft die App mit der Spiel-Engine Godot. Diese Fassung lief bisher nur auf einem Mac mit Apple-Chip. **Windows, Linux und Intel-Mac sind ungetestet**, Rückmeldungen sind sehr willkommen. Startet sie bei dir nicht, gibt es weiterhin [0.2.2](https://github.com/Silberkorn/late-apex-rc/releases/tag/v0.2.2).

**Du hattest 0.2.2 oder älter?** Schließ zuerst die alte App. Beim ersten Start übernimmt die App Sterne, Bestzeiten, Fahrer und Einstellungen vom selben Computer. Nur die Fernsteuerung musst du einmal neu einrichten. Die alten Daten bleiben liegen. Auf dem Mac ersetzt du die alte App durch die neue.

Die Pakete sind nicht mit einem Entwicklerzertifikat signiert. Beim ersten Start warnt deshalb das System:

- **macOS:** Einmal versuchen, die App zu öffnen, dann unter Systemeinstellungen, Datenschutz & Sicherheit erlauben.
- **Windows:** „Weitere Informationen“, dann „Trotzdem ausführen“.

Beim Start fragt die App bei GitHub nach, ob es eine neuere Version gibt, und zeigt das auf der Startseite. Dort kannst du oben rechts auch selbst suchen. Über dich oder deine Fahrten schickt sie nichts, und sie läuft auch ohne Internet.

### Mindestanforderungen

Gemeint ist „spielbar“, also etwa 30 Bilder pro Sekunde mit einfacher Grafik.

| | Windows | Mac |
|---|---|---|
| System | Windows 10, 64 Bit* | macOS 13 mit Apple-Chip, macOS 11 mit Intel-Chip* |
| Prozessor | 2 Kerne, Intel oder AMD* | Apple-Chip oder Intel |
| Arbeitsspeicher | 8 GB* | 8 GB* |
| Grafik | eingebaute Grafik ab etwa 2017, zum Beispiel Intel UHD 620, mit Vulkan oder DirectX 12* | die eingebaute* |
| Freier Platz | 500 MB | 500 MB |

\* Geschätzt oder Angabe der Engine, nicht auf solchen Rechnern getestet. Gemessen auf einem Mac mit M4 Pro: Das Spiel braucht rund 0,8 GB Arbeitsspeicher. Läuft es bei dir auf einem schwachen Rechner gut oder schlecht, [schreib uns das](https://github.com/Silberkorn/late-apex-rc/issues).

Unter Linux brauchst du ein aktuelles 64-Bit-System mit Intel- oder AMD-Prozessor, sonst gilt dasselbe wie für Windows.

Ruckelt es, vereinfacht das Spiel die Grafik nach ein paar Sekunden von selbst. Hilft das nicht, mach das Fenster kleiner und schließ andere Programme. Zum Üben reicht die Tastatur, besser ist ein [Sender mit USB](docs/fernsteuerungen.md).

## Aus dem Quellcode starten

Du brauchst [Node.js](https://nodejs.org) ab Version 22.12 und [Godot](https://godotengine.org/download) 4.8 (Standard, ohne .NET).

```bash
git clone https://github.com/Silberkorn/late-apex-rc.git
cd late-apex-rc
npm install
node tools/godot-export/erzeugen.mjs
godot --path godot
```

Die vierte Zeile erzeugt aus `src/` Modelle, Ansagen und Schriften für Godot. Das ist einmal nötig und nach Änderungen dort.

In `src/` liegt auch die bisherige Fassung in TypeScript. Sie ist die Vorlage für die Godot-Fassung. `npm run dev` startet sie im Browser.

## Was sich noch nicht einstellen lässt

Der Einfachheit halber kann man am Auto selbst bisher nichts einstellen: keine Motorleistung, keine Geometrie und kein Setup wie Federn, Dämpfer, Reifen oder Übersetzung. Du wählst zwischen fertigen Autos. Einstellen lassen sich Expo für die Lenkung und EPA für Lenkung, Gas und Bremse.

## Wie genau ist das?

Die Fahrzeugwerte sind plausibel gewählt, nicht an einem echten Auto gemessen. Bremspunkte in Metern gelten deshalb nur in der Simulation. Übertragbar sind Ablauf, Blick und Timing.

Die Teppichstrecke ist einer echten Vereinshalle nachgebaut, nach einem Ultraweitwinkelfoto. Maßstab und Fahrtrichtung sind geschätzt.

Die Lehmstrecke hat eine echte Strecke als Vorbild. Der Verlauf ist aus einem Foto abgeleitet, Höhen und Sprünge sind geschätzt. Die Sporthalle ist nach einem Video gebaut, auch ihre Maße sind geschätzt. Der Hangar ist aus Standbildern rekonstruiert. Die Maße sind geschätzt und Teile des Innenfelds ergänzt. Teppich-Offroad ist aus einem Foto vermessen, die Höhen und eine verdeckte Ecke sind geschätzt. Die Werte der Buggys und ihr Verhalten in der Luft sind ebenfalls Annahmen.

## Mitmachen

Fehler melden und Ideen einbringen geht auch auf Deutsch, am besten als [Issue](https://github.com/Silberkorn/late-apex-rc/issues). Wie du Code beiträgst, allein oder mit einem KI-Agent, steht auf Englisch in [CONTRIBUTING.md](CONTRIBUTING.md). Der Aufbau des Projekts steht in der [englischen Beschreibung](README.md#project-layout).

## Lizenz

Copyright (C) 2026 Silberkorn. LateApexRC ist freie Software unter der [GNU General Public License, Version 3](LICENSE) (GPL-3.0-only). Die Versionen bis einschließlich 0.1.2 sind unter der MIT-Lizenz erschienen und bleiben darunter.

Kurz gesagt: Du darfst LateApexRC nutzen, ändern und weitergeben. Wer es weitergibt, ob geändert oder nicht, muss den Quellcode unter derselben Lizenz mitgeben. Eine Garantie gibt es nicht. Verbindlich ist nur der Lizenztext selbst.

Schriften, Fotos und Bibliotheken anderer stehen in [THIRD-PARTY.md](THIRD-PARTY.md). Die Ansagen sind künstlich erzeugt.
