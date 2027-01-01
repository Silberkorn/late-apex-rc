# Welche Fernsteuerungen funktionieren?

**Deutsch** · [English](transmitters.md)

LateApexRC läuft mit jeder Fernsteuerung, die sich am Computer als USB-Gamecontroller (Joystick) meldet. Diese Liste behandelt Pistolensender. Stand Januar 2027.

**Hilf mit, sie zu vervollständigen:** [Melde deine Fernsteuerung](https://github.com/Silberkorn/late-apex-rc/issues/new?template=test-report.yml), egal ob sie funktioniert oder nicht. Beides hilft anderen.

## Tipp: günstig einsteigen

- **Du brauchst eine neue Fernsteuerung:** Die günstigsten mit beschriebenem USB-Simulator sind nach unserer Suche FlySky FS-G7P und FS-G7P+, ab [etwa 90 €](https://www.gl-racing.de/Flysky-FS-G7P-Sender-10-Kanal-mit-1-Empfaenger-Flysky/FS096) mit Empfänger. Mit LateApexRC hat sie noch niemand getestet. Die RadioMaster MT12 ist getestet und kostet [etwa 155 €](https://www.rotorama.com/product/radiomaster-mt12).
- **Du hast schon eine Fernsteuerung mit Empfänger:** Dann reicht ein Adapter. Wer löten und einen Mikrocontroller programmieren kann, baut ihn aus einem Pro Micro (Platine [etwa 9 €](https://www.berrybase.de/kompatibler-arduino-pro-micro-mit-atmel-mega-32u4-prozessor), [Bauanleitung und Software RCUSB](https://kekse23.de/2017.02.22/778/diy-rc-usb-adapter-fuer-vrc-pro/)). Fertig gibt es zum Beispiel den [DLA-USB-RC](https://rsrc.biz/en/electronic/10499-usb-adapter-for-rc-transmitters-and-pc-simulators.html) für etwa 50 €. Ein Adapter mit Pro Micro ist mit LateApexRC [getestet](#wenn-deine-fernsteuerung-es-nicht-kann), der DLA-USB-RC noch nicht.
- **Reine USB-Controller in Pistolenform** gab es früher, zum Beispiel von VRC ([2011 eingestellt](https://www.vrcworld.com/news.aspx?y=2011&m=10&id=170)) und HSP. Einen, der heute sicher lieferbar ist, haben wir nicht gefunden.

Preise ohne Versand, Stand 1. Januar 2027.

## Direkt per USB

| Fernsteuerung | Stand | Hinweise |
|---|---|---|
| RadioMaster MT12 | **Mit LateApexRC getestet**, unter Windows und am Mac mit Apple-Chip | Beim Anstecken „Joystick“ wählen. [EdgeTX-Anleitung](https://manual.edgetx.org/color-radios/model-settings/model-setup/usb-joystick) |
| Futaba T10PX | Laut Handbuch, noch nicht getestet | Arbeitet per USB-Kabel als Gamecontroller. Futaba weist darauf hin, dass manche Spiele nicht gehen. [Handbuch](https://www.manualslib.com/manual/2387990/Futaba-T10px.html) |
| FlySky Noble NB4 | Laut Handbuch, noch nicht getestet | USB-Simulator, ab Werk eingeschaltet. [Handbuch](https://static1.squarespace.com/static/5bc852d6b9144934c40d499c/t/620dbf81ebd73a7c7fc585a9/1645068232203/Noble__NB4__User__manual__202200210-EN.PDF) |
| FlySky Noble NB4+ | Laut Handbuch, noch nicht getestet | USB-Simulator, ab Werk eingeschaltet. Sonst: System > USB Setup > USB Function. [Handbuch](https://www.flysky-eu.com/en/transmitter/nb4-plus/manual) |
| FlySky Noble NB4 Pro und Pro+ | Laut Handbuch, noch nicht getestet | USB-Simulator, ab Werk eingeschaltet. [Handbuch Pro](https://manualshive.com/en/manual/flysky/noble-pro/2312267?page=6), [Handbuch Pro+](https://images.amainhobbies.com/images/resources/FSY-NOBLEPRO+/Manuals/1-Noble_NB4_Pro+_AFHDS3_18-Channel_2.4GHz_Radio_System%20-%20Manual.pdf) |
| FlySky FS-G7P und FS-G7P+ | Laut Kurzanleitung, noch nicht getestet | Der USB-C-Anschluss dient auch als USB-Simulator. [Anleitung](https://manuals.plus/flysky/fs-g7p-surface-radio-with-receiver-manual) |
| FlySky FS-iT4S | Laut Handbuch, noch nicht getestet | USB-Funktion auf Simulator stellen, sonst lädt der Anschluss nur. [Handbuch](https://manualshive.com/en/manual/fly-sky/fs-it4s/2311164?page=39) |

„Laut Handbuch“ heißt: Der Hersteller beschreibt die Funktion. Mit LateApexRC hat es noch niemand bestätigt.

## Nur mit Simulatorkabel

RadioLink RC4GS V3, RC6GS V3 und RC8X haben für Simulatoren einen eigenen DSC-Anschluss. Dafür brauchst du ein passendes Simulatorkabel von DSC auf USB. Am USB-Anschluss meldet sich die RC8X als Laufwerk, nicht als Gamecontroller ([Handbuch](https://www.eurorc.com/files/manuals/Radiolink/RC8X%20User%20Manual-2022.11.4.pdf)).

## Nichts gefunden

Für Sanwa, KO Propo, Pistolensender von Spektrum, andere Futaba-Modelle sowie FlySky FS-GT5 und FS-G11P haben wir keine verlässliche Quelle für einen Gamecontroller-Modus gefunden. Das heißt nicht, dass es nicht geht. Hast du so eine Fernsteuerung, probier es bitte aus und sag uns Bescheid.

## Wenn deine Fernsteuerung es nicht kann

Es gibt Adapter, die einen Empfänger zum USB-Gamecontroller machen. Du bindest den Empfänger wie gewohnt an deine Fernsteuerung und steckst Lenkung und Gas in den Adapter. Das sollte mit fast jeder Fernsteuerung gehen.

| Fernsteuerung | Stand | Hinweise |
|---|---|---|
| Carson Reflex Wheel Pro 3 | **Mit LateApexRC getestet**, unter Windows 11 | Hat kein USB, lief über einen Adapter mit Pro Micro (ATmega32U4, 5 V, 16 MHz, USB-C). Software: [RCUSB, 4Ch Version 1.1](https://kekse23.de/2017.02.22/778/diy-rc-usb-adapter-fuer-vrc-pro/). Quelle: Rückmeldung aus der Community, Januar 2027 |

So ist der getestete Adapter gebaut:

- **Platine:** Pro Micro mit ATmega32U4, 5 V und 16 MHz. Andere Platinen wie Pro Mini, Nano oder ESP32 gehen damit nicht.
- **Empfänger:** Er braucht einzelne Servoausgänge und muss 5 V vertragen. Das Signal von Kanal 1 (Lenkung) kommt an Pin 3, das von Kanal 2 (Gas und Bremse) an Pin 2. Plus kommt an VCC, Minus an GND.
- **Strom:** Er kommt über USB vom Computer. Schließ keinen Akku und keinen Regler am Empfänger an und zieh USB ab, bevor du lötest oder umsteckst.
- **Software:** In der Arduino IDE die [Joystick-Bibliothek](https://github.com/MHeironimus/ArduinoJoystickLibrary) als ZIP einbinden, als Platine „Arduino Leonardo“ wählen und das Programm hochladen.
- **In LateApexRC:** Der Adapter meldet sich als Gamecontroller, zum Beispiel als „Arduino Leonardo“. Er hat keine Knöpfe. In die Pause kommst du, indem du im Stand die Bremse hältst.

Es gibt auch eine [überarbeitete Fassung der Software](https://github.com/yarda/RCUSB4), die sich die Endlagen merkt. Mit LateApexRC hat sie noch niemand getestet.

## So probierst du es aus

1. Klemm den Akku im RC-Auto ab.
2. Verbinde die Fernsteuerung mit einem USB-**Datenkabel** und wähl „Joystick“, „Simulator“ oder „Gamecontroller“, falls sie fragt.
3. Starte LateApexRC und beweg das Lenkrad. Die Leiste unten zeigt, ob die Fernsteuerung erkannt wurde.
4. [Schick uns dein Ergebnis](https://github.com/Silberkorn/late-apex-rc/issues/new?template=test-report.yml).
