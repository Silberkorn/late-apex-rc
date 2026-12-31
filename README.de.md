# LateApexRC

**Deutsch** · [English](README.md)

> **Public Beta:** LateApexRC funktioniert, ist aber noch jung. Rechne mit Ecken und Kanten und mit Änderungen, und [sag gern Bescheid](https://github.com/Silberkorn/late-apex-rc/issues), was dir auffällt.

Ein Fahrtrainer für 1/10-Onroad-Autos. Du lenkst mit deiner eigenen RC-Fernsteuerung am USB-Anschluss und stehst dort, wo du auch an der Strecke stehst: auf dem Fahrerstand.

![Geführte Runde auf der Clubstrecke, gesehen vom Fahrerstand](docs/images/de/race-club.jpg)

- **Freies Fahren:** sechs Pylonen-Übungen auf dem Parkplatz, bei denen man lernt, rechtzeitig zurückzulenken. Dazu Fahren ohne Übung auf dem Parkplatz oder in der Halle.
- **Rennstrecke:** Bremspunkte und Kurven auf Asphalt oder Teppich. Erst geführt, dann nur mit Bremstafeln, dann frei. Ganze Runden oder eine Kurve einzeln.
- **Deine Fernsteuerung:** jede, die sich am USB-Anschluss als Gamecontroller meldet. [Welche gehen?](docs/fernsteuerungen.md) Bitte [melde uns deine](https://github.com/Silberkorn/late-apex-rc/issues/new?template=test-report.yml). Expo für die Lenkung und EPA für Lenkung, Gas und Bremse stellst du in der App ein.
- **Sprachen:** Deutsch, Englisch, Französisch und Spanisch, für Texte und Ansagen. Französisch und Spanisch hat noch niemand mit dieser Muttersprache gegengelesen.

**[Anleitung mit Screenshots](docs/anleitung.md)** · **[Downloads](https://github.com/Silberkorn/late-apex-rc/releases)** · **[Mitmachen, auch mit KI-Agents (Englisch)](CONTRIBUTING.md)**

## Warum es das gibt

Ich wollte etwas, womit mein 8-jähriger Sohn üben kann und womit ich selbst gezielt Bremspunkte und Kurven trainieren kann. In VRC Pro und ähnlichen Simulatoren hatte ich das nicht gefunden.

LateApexRC soll VRC Pro oder andere Simulatoren nicht ersetzen. Es ist eine kleine Übungshilfe, die daneben steht.

## Installieren

Lade die Datei für dein System von der [Release-Seite](https://github.com/Silberkorn/late-apex-rc/releases):

| System | Datei |
|---|---|
| Mac mit Apple-Chip | `…-mac-arm64.dmg` |
| Mac mit Intel-Chip | `…-mac-x64.dmg` |
| Windows | `…-windows.exe`, startet ohne Installation |
| Linux | `…-linux.AppImage`, vorher ausführbar machen |

Das ist eine Public Beta. Sie läuft auf Macs mit Apple-Chip und bei einem ersten Tester unter Windows. **Linux und Intel-Mac sind noch ungetestet**, Rückmeldungen sind sehr willkommen.

Die Pakete sind nicht mit einem Entwicklerzertifikat signiert. Beim ersten Start warnt deshalb das System:

- **macOS:** Einmal versuchen, die App zu öffnen, dann unter Systemeinstellungen, Datenschutz & Sicherheit erlauben.
- **Windows:** „Weitere Informationen“, dann „Trotzdem ausführen“.

Beim Start fragt die App bei GitHub nach, ob es eine neuere Version gibt, und zeigt dann einen Hinweis auf der Startseite. Über dich oder deine Fahrten schickt sie nichts, und sie läuft auch ohne Internet.

## Aus dem Quellcode starten

Du brauchst [Node.js](https://nodejs.org) ab Version 22.12.

```bash
git clone https://github.com/Silberkorn/late-apex-rc.git
cd late-apex-rc
npm install
npm run app
```

`npm run dev` startet stattdessen im Browser (Chrome oder Edge empfohlen).

## Was sich noch nicht einstellen lässt

Der Einfachheit halber kann man am Auto selbst bisher nichts einstellen: keine Motorleistung, keine Geometrie und kein Setup wie Federn, Dämpfer, Reifen oder Übersetzung. Du wählst zwischen fertigen Autos. Einstellen lassen sich Expo für die Lenkung und EPA für Lenkung, Gas und Bremse.

## Wie genau ist das?

Die Fahrzeugwerte sind plausibel gewählt, nicht an einem echten Auto gemessen. Bremspunkte in Metern gelten deshalb nur in der Simulation. Übertragbar sind Ablauf, Blick und Timing.

Die Teppichstrecke ist der Halle des MCC Fellbach nachgebaut, nach einem Ultraweitwinkelfoto. Maßstab und Fahrtrichtung sind geschätzt.

## Mitmachen

Fehler melden und Ideen einbringen geht auch auf Deutsch, am besten als [Issue](https://github.com/Silberkorn/late-apex-rc/issues). Wie du Code beiträgst, allein oder mit einem KI-Agent, steht auf Englisch in [CONTRIBUTING.md](CONTRIBUTING.md). Der Aufbau des Projekts steht in der [englischen Beschreibung](README.md#project-layout).

## Lizenz

[MIT](LICENSE). Schriften, Fotos und Bibliotheken anderer stehen in [THIRD-PARTY.md](THIRD-PARTY.md). Die Ansagen sind künstlich erzeugt. Name und Banner des MCC Fellbach fallen nicht unter die MIT-Lizenz.
