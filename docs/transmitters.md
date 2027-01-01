# Which transmitters work?

[Deutsch](fernsteuerungen.md) · **English**

LateApexRC works with any transmitter that shows up on the computer as a USB game controller (joystick). This list covers pistol-grip transmitters. As of January 2027.

**Please help complete it:** [Report your transmitter](https://github.com/Silberkorn/late-apex-rc/issues/new?template=test-report.yml), whether it works or not. Both help others.

## Tip: starting on a budget

- **You need a new transmitter:** The cheapest we found with a documented USB simulator are the FlySky FS-G7P and FS-G7P+, from [about €90](https://www.gl-racing.de/Flysky-FS-G7P-Sender-10-Kanal-mit-1-Empfaenger-Flysky/FS096) including a receiver. Nobody has tested them with LateApexRC yet. The RadioMaster MT12 is tested and costs [about €155](https://www.rotorama.com/product/radiomaster-mt12).
- **You already have a transmitter and receiver:** An adapter is enough. If you can solder and program a microcontroller, build one from a Pro Micro (board [about €9](https://www.berrybase.de/kompatibler-arduino-pro-micro-mit-atmel-mega-32u4-prozessor), [RCUSB instructions and software, in German](https://kekse23.de/2017.02.22/778/diy-rc-usb-adapter-fuer-vrc-pro/)). Ready-made ones exist too, for example the [DLA-USB-RC](https://rsrc.biz/en/electronic/10499-usb-adapter-for-rc-transmitters-and-pc-simulators.html) for about €50. A Pro Micro adapter has been [tested](#if-your-transmitter-cannot-do-it) with LateApexRC, the DLA-USB-RC has not.
- **Pure USB controllers shaped like a pistol transmitter** used to exist, for example from VRC ([discontinued in 2011](https://www.vrcworld.com/news.aspx?y=2011&m=10&id=170)) and HSP. We did not find one that is reliably available today.

Prices without shipping, as of 1 January 2027.

## Directly over USB

| Transmitter | Status | Notes |
|---|---|---|
| RadioMaster MT12 | **Tested with LateApexRC** on Windows and on a Mac with Apple chip | Choose “Joystick” when you plug it in. [EdgeTX manual](https://manual.edgetx.org/color-radios/model-settings/model-setup/usb-joystick) |
| Futaba T10PX | According to the manual, not tested yet | Works as a game controller over a USB cable. Futaba notes that some games cannot be used. [Manual](https://www.manualslib.com/manual/2387990/Futaba-T10px.html) |
| FlySky Noble NB4 | According to the manual, not tested yet | USB simulator, on by default. [Manual](https://static1.squarespace.com/static/5bc852d6b9144934c40d499c/t/620dbf81ebd73a7c7fc585a9/1645068232203/Noble__NB4__User__manual__202200210-EN.PDF) |
| FlySky Noble NB4+ | According to the manual, not tested yet | USB simulator, on by default. Otherwise: System > USB Setup > USB Function. [Manual](https://www.flysky-eu.com/en/transmitter/nb4-plus/manual) |
| FlySky Noble NB4 Pro and Pro+ | According to the manual, not tested yet | USB simulator, on by default. [Manual Pro](https://manualshive.com/en/manual/flysky/noble-pro/2312267?page=6), [manual Pro+](https://images.amainhobbies.com/images/resources/FSY-NOBLEPRO+/Manuals/1-Noble_NB4_Pro+_AFHDS3_18-Channel_2.4GHz_Radio_System%20-%20Manual.pdf) |
| FlySky FS-G7P and FS-G7P+ | According to the quick start guide, not tested yet | The USB-C port also serves as USB simulator. [Guide](https://manuals.plus/flysky/fs-g7p-surface-radio-with-receiver-manual) |
| FlySky FS-iT4S | According to the manual, not tested yet | Set the USB function to simulator, otherwise the port only charges. [Manual](https://manualshive.com/en/manual/fly-sky/fs-it4s/2311164?page=39) |

“According to the manual” means that the manufacturer describes the function. Nobody has confirmed it with LateApexRC yet.

## Only with a simulator cable

RadioLink RC4GS V3, RC6GS V3 and RC8X have a separate DSC port for simulators. You need a matching DSC-to-USB simulator cable. On the RC8X, the USB port shows up as a drive, not as a game controller ([manual](https://www.eurorc.com/files/manuals/Radiolink/RC8X%20User%20Manual-2022.11.4.pdf)).

## Nothing found

For Sanwa, KO Propo, Spektrum pistol transmitters, other Futaba models, FlySky FS-GT5 and FS-G11P we found no reliable source for a game controller mode. That does not mean it is impossible. If you own one, please try it and tell us.

## If your transmitter cannot do it

There are adapters that turn a receiver into a USB game controller. You bind the receiver to your transmitter as usual and plug steering and throttle into the adapter. This should work with almost any transmitter.

| Transmitter | Status | Notes |
|---|---|---|
| Carson Reflex Wheel Pro 3 | **Tested with LateApexRC**, on Windows 11 | Has no USB and was used with a Pro Micro adapter (ATmega32U4, 5 V, 16 MHz, USB-C). Software: [RCUSB, 4Ch version 1.1](https://kekse23.de/2017.02.22/778/diy-rc-usb-adapter-fuer-vrc-pro/). Source: community feedback, January 2027 |

How the tested adapter is built:

- **Board:** Pro Micro with ATmega32U4, 5 V and 16 MHz. Other boards such as Pro Mini, Nano or ESP32 do not work with this software.
- **Receiver:** It needs separate servo outputs and has to accept 5 V. The signal of channel 1 (steering) goes to pin 3, channel 2 (throttle and brake) to pin 2. Plus goes to VCC, minus to GND.
- **Power:** It comes from the computer over USB. Do not connect a battery or speed controller to the receiver, and unplug USB before you solder or change cables.
- **Software:** In the Arduino IDE, add the [joystick library](https://github.com/MHeironimus/ArduinoJoystickLibrary) as a ZIP, choose “Arduino Leonardo” as the board and upload the program.
- **In LateApexRC:** The adapter shows up as a game controller, for example as “Arduino Leonardo”. It has no buttons. To pause, hold the brake while the car is standing still.

There is also a [revised version of the software](https://github.com/yarda/RCUSB4) that remembers the end points. Nobody has tested it with LateApexRC yet.

## How to check

1. Disconnect the battery in your RC car.
2. Connect the transmitter with a USB **data** cable and choose “Joystick”, “Simulator” or “Game controller” if it asks.
3. Start LateApexRC and move the wheel. The bar at the bottom shows whether the transmitter was found.
4. [Send us your result](https://github.com/Silberkorn/late-apex-rc/issues/new?template=test-report.yml).
