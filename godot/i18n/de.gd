## Texte: Deutsch, die Vorlage für die anderen Sprachen. Wo ein Wert eingesetzt wird, steht der Satz in Teilen: {"parts": ["Runde ", ""]},
## mit "one" für die Einzahl. Alles unter "spoken" wird gesprochen, siehe tools/stimme/erzeugen.sh.
extends RefCounted

const DATA := {
	"name": "Deutsch",
	"locale": "de-DE",
	"messages": {
		"common": {
			"track": "Strecke",
			"back": "Zurück",
			"done": "Fertig",
			"again": "Nochmal",
			"go": "Los!",
			"help": "Hilfe",
			"car": "Auto",
			"language": "Sprache",
			"demo": {
				"parts": [
					"",
					", vorgemacht"
				]
			},
			"stars": {
				"parts": [
					"",
					" von 3 Sternen"
				]
			}
		},
		"pick": {
			"track": "Strecke wählen",
			"car": "Auto wählen",
			"place": "Wo willst du fahren?",
			"onroad": "Onroad",
			"offroad": "Offroad",
			"best": {
				"parts": [
					"Bestzeit ",
					""
				]
			},
			"bestLabel": "Bestzeit"
		},
		"home": {
			"update": {
				"search": "Nach Updates suchen",
				"searching": "Suche läuft …",
				"current": {
					"parts": [
						"Version ",
						" ist aktuell"
					]
				},
				"failed": "Hat nicht geklappt. Nochmal?",
				"found": {
					"parts": [
						"Version ",
						" herunterladen"
					]
				}
			},
			"parking": "Freies Fahren",
			"parkingHint": "Kurven üben mit Pylonen",
			"race": "Rennstrecke",
			"raceHint": "Bremspunkte und Kurven",
			"noRadio": "Keine Fernsteuerung erkannt. Anschließen und kurz das Lenkrad bewegen, sonst gelten die Pfeiltasten.",
			"ready": {
				"parts": [
					"",
					" ist bereit. Lenkrad wählt aus, Gas bestätigt."
				]
			},
			"notSetUp": {
				"parts": [
					"",
					" ist angeschlossen, aber noch nicht eingerichtet."
				]
			}
		},
		"profiles": {
			"title": "Wer fährt?",
			"unnamed": {
				"parts": [
					"Fahrer ",
					""
				]
			},
			"add": "Neuer Fahrer",
			"rename": "Name ändern",
			"name": "Name",
			"hint": "Jeder Fahrer hat eigene Sterne, Bestzeiten und Einstellungen. Eingerichtete Fernsteuerungen gelten für alle.",
			"remove": "Fahrer löschen",
			"removeTitle": {
				"parts": [
					"",
					" löschen?"
				]
			},
			"removeHint": "Sterne, Bestzeiten und Einstellungen dieses Fahrers sind dann weg.",
			"removeYes": "Löschen",
			"removeNo": "Behalten",
			"stars": {
				"parts": [
					"",
					" Sterne"
				],
				"one": "1 Stern"
			}
		},
		"radio": {
			"name": "Fernsteuerung",
			"setUp": "Fernsteuerung einrichten",
			"setUpPad": {
				"parts": [
					"",
					" einrichten"
				]
			},
			"connect": "Fernsteuerung anschließen",
			"connectSteps": [
				"Mach zuerst dein RC-Auto stromlos, damit es nicht losfährt.",
				"Schalte die Fernsteuerung ein und verbinde sie per USB mit einem Datenkabel. Fragt sie nach einem Modus, wähl „Joystick“ oder „Gamecontroller“.",
				"Beweg danach kurz das Lenkrad. Erst dann gibt das System die Fernsteuerung frei."
			],
			"noThrottle": "Vom Gashebel kommt nichts an. Ist die Gassperre aktiv? Mach zuerst das Auto stromlos, dann lös die Sperre am Sender.",
			"steps": {
				"neutral": "Mitte",
				"left": "Links",
				"right": "Rechts",
				"full": "Gas",
				"brake": "Bremse"
			},
			"neutral": "Halte die Fernsteuerung ruhig. Lenkrad und Hebel bleiben in der Mitte.",
			"left": "Dreh das Lenkrad ganz nach links und halte es dort.",
			"right": "Dreh das Lenkrad ganz nach rechts und halte es dort.",
			"full": "Zieh den Gashebel ganz durch und halte ihn.",
			"brake": "Drück den Hebel ganz nach vorn auf Bremse und halte ihn.",
			"done": "Fertig eingerichtet."
		},
		"sound": {
			"title": "Ton",
			"all": "Ton insgesamt",
			"voice": "Ansagen",
			"signals": "Hinweistöne",
			"car": "Fahrgeräusche",
			"hints": {
				"all": "Schaltet alles ein oder aus, auch mit der Taste M",
				"voice": "Gesprochene Hinweise",
				"signals": "Pieptöne zum Lenken und Bremsen, Sterne und Runden",
				"car": "Motor, Reifen und umfallende Pylonen"
			},
			"on": "An",
			"off": "Aus"
		},
		"expo": {
			"title": "Expo und EPA",
			"scope": "Gilt für",
			"allCars": "Alle Autos",
			"allCarsHint": "Autos ohne eigene Werte",
			"own": "Eigene Werte",
			"shared": "Noch wie alle Autos",
			"reset": "Wie alle Autos",
			"pickCar": "Für welches Auto?",
			"lead": "Expo macht die Lenkung um die Mitte feiner.",
			"expo": "Expo",
			"epaLead": "EPA begrenzt, wie weit Lenkung, Gas und Bremse höchstens gehen. Mit zu wenig Einschlag gehen enge Kurven nicht mehr.",
			"epaLeft": "EPA links",
			"epaRight": "EPA rechts",
			"epaGas": "EPA Gas",
			"epaBrake": "EPA Bremse",
			"epaPedals": "Weniger Gas macht das Auto langsamer, weniger Bremse den Bremsweg länger. Die Bremspunkte passen sich an.",
			"edit": "Gas öffnet einen Wert, das Lenkrad ändert ihn, Gas übernimmt.",
			"less": "Weniger",
			"more": "Mehr",
			"off": "Ohne Expo: Die Räder folgen dem Lenkrad gleichmäßig.",
			"effect": {
				"parts": [
					"Halb gedrehtes Lenkrad gibt ",
					" % statt 50 % Einschlag."
				]
			},
			"note": {
				"parts": [
					"Gilt für ",
					" und wird sofort gespeichert. Ist am Sender schon Expo eingestellt, stell es dort auf 0, sonst wirkt es doppelt."
				]
			},
			"graph": "Kennlinie: Einschlag der Räder je Lenkradstellung",
			"wheelLeft": "Lenkrad links",
			"wheelRight": "Lenkrad rechts",
			"tyresLeft": "Räder links",
			"tyresRight": "Räder rechts"
		},
		"controls": {
			"title": "Steuerung",
			"radio": "Fernsteuerung",
			"keyboard": "Tastatur",
			"driving": "Beim Fahren",
			"menus": "In den Menüs",
			"space": "Leertaste",
			"or": "oder",
			"rows": {
				"steer": [
					"Lenken",
					"Lenkrad drehen"
				],
				"throttle": [
					"Gas geben",
					"Hebel ziehen"
				],
				"brake": [
					"Bremsen, danach rückwärts",
					"Hebel drücken"
				],
				"pause": [
					"Pause",
					"Knopf, oder im Stand 3 Sekunden bremsen"
				],
				"marshal": [
					"Helfer stellt das Auto zurück",
					"Knopf, wenn das Auto nicht weiterkommt"
				],
				"restart": [
					"Neu starten",
					"in der Pause"
				],
				"camera": [
					"Ansicht wechseln",
					"in der Pause"
				],
				"sound": [
					"Ton an oder aus",
					"im Menü „Ton“"
				],
				"select": [
					"Auswählen",
					"Lenkrad drehen"
				],
				"confirm": [
					"Bestätigen",
					"Hebel ziehen"
				],
				"back": [
					"Zurück",
					"Hebel drücken"
				]
			}
		},
		"hud": {
			"demo": "Vormachen",
			"camera": "Ansicht wechseln",
			"menu": "Menü",
			"pause": "Pause",
			"resume": "Weiter",
			"pauseHint": "Knopf am Sender: Pause",
			"brakeIn": "Bremsen in",
			"restart": "Neu starten",
			"exit": "Beenden",
			"key": {
				"parts": [
					"Taste ",
					""
				]
			},
			"brake": "Bremsen",
			"wheel": "Stellung des Lenkrads"
		},
		"parking": {
			"help": {
				"full": {
					"name": "Viel Hilfe",
					"hint": "Farbband, Sollmarke am Lenkrad, Ton und Ansage"
				},
				"some": {
					"name": "Etwas Hilfe",
					"hint": "Grüner Strich und Ton zum Zurücklenken"
				},
				"none": {
					"name": "Allein",
					"hint": "Nur die Pylonen"
				}
			},
			"free": "Ohne Übung fahren",
			"freeLot": "Parkplatz",
			"freeLotHint": "Viel Platz und ein paar Pylonen",
			"freeGo": "Losfahren",
			"demo": "Schau auf das Lenkrad: einlenken, halten, ruhig zurück zur Mitte.",
			"pullToStart": "Zieh am Gas, dann geht es los.",
			"steerLeft": "Nach links lenken",
			"steerRight": "Nach rechts lenken",
			"unwind": "Zurück zur Mitte",
			"next": "Nächste Übung",
			"lessHelp": "Mit weniger Hilfe",
			"choose": "Zur Auswahl",
			"traceLegend": "Hier war das Lenkrad noch eingeschlagen.",
			"endless": "Ohne Ende",
			"loopStart": "Zieh am Gas. Zum Aufhören: Knopf am Sender oder im Stand 3 Sekunden bremsen.",
			"exercises": "Übungen",
			"around": {
				"left": "links herum",
				"right": "rechts herum"
			},
			"brakeMiss": {
				"parts": [
					"",
					" m von der Mitte"
				]
			},
			"release": "Lass den Hebel los, dann geht es weiter.",
			"brakeHits": {
				"parts": [
					"",
					" von ",
					" Mal in der Box"
				]
			},
			"lessons": {
				"rechts": "Rechts um die Ecke",
				"links": "Links um die Ecke",
				"zickzack": "Erst rechts, dann links",
				"kehre": "Umdrehen und zurück",
				"slalom": "Slalom",
				"acht": "Die große Acht",
				"oval": "Oval",
				"rundkurs": "Kleiner Rundkurs",
				"bremsen": "Bremsen auf den Punkt"
			}
		},
		"race": {
			"help": {
				"full": {
					"name": "Geführt",
					"hint": "Farbige Ideallinie, Bremstafeln, Countdown und Ansagen"
				},
				"some": {
					"name": "Bremspunkte",
					"hint": "Bremstafeln und Scheitelpunkte, ein Ton zum Bremsen"
				},
				"none": {
					"name": "Frei",
					"hint": "Keine Hilfe, nur die Auswertung danach"
				}
			},
			"tracks": {
				"club": "Clubstrecke",
				"hall": "Teppichstrecke",
				"carpetOffroad": "Teppich-Offroad",
				"clay": "Lehmstrecke",
				"arena": "Sporthalle",
				"hangar": "Hangar"
			},
			"trackHints": {
				"club": "Draußen, Asphalt, 126 m",
				"hall": "In der Halle, viel Grip, enge Gassen",
				"carpetOffroad": "Teppich, Rampen, drüber und drunter, 93 m",
				"clay": "Draußen, Lehm, Sprünge und Brücke, 104 m",
				"arena": "Teppich, Holzrampen und Steilwand, 146 m",
				"hangar": "Teppich, Doppelwelle und Steilwand, 141 m"
			},
			"cars": {
				"trainer": {
					"name": "Übungsauto",
					"hint": "Ganz ruhig, bis 13 km/h"
				},
				"stock": {
					"name": "Cup-Coupé",
					"hint": "Einsteigerklasse, bis 29 km/h"
				},
				"club": {
					"name": "Prototyp",
					"hint": "Leicht und schnell, bis 47 km/h"
				},
				"buggyClassic": {
					"name": "Buggy klassisch",
					"hint": "Heckantrieb, bis 28 km/h"
				},
				"buggy4wd": {
					"name": "Buggy Allrad",
					"hint": "Bis 47 km/h"
				},
				"monsterVan": {
					"name": "Monster-Van",
					"hint": "Dicke Reifen, steigt und kippelt"
				}
			},
			"fiveLaps": "5 Runden fahren",
			"best": "Bestzeit mit diesem Auto",
			"ideal": "Ideale Runde mit diesem Auto",
			"drillTitle": "Eine Kurve einzeln üben",
			"drill": {
				"parts": [
					"",
					" üben"
				]
			},
			"map": "Streckenplan mit nummerierten Kurven",
			"readyLap": "Zieh am Gas, dann startet die Runde.",
			"readyDrill": "Zieh am Gas. Das Auto rollt schon mit Tempo auf die Kurve zu.",
			"reset": "Zurückgesetzt. Diese Runde zählt nicht.",
			"callMarshal": "Leertaste oder Knopf am Sender: Der Streckenposten stellt dein Auto zurück.",
			"lap": "Runde",
			"lapDone": {
				"parts": [
					"Runde ",
					""
				]
			},
			"lapInvalid": {
				"parts": [
					"Runde ",
					", zählt nicht: neben der Strecke"
				]
			},
			"lapOf": {
				"parts": [
					"Runde ",
					" von ",
					""
				]
			},
			"tryOf": {
				"parts": [
					"Versuch ",
					" von ",
					""
				]
			},
			"bestLap": "Beste Runde",
			"noCleanLap": "Noch keine saubere Runde",
			"empty": "Fahr mindestens eine Kurve komplett durch, dann steht hier deine Auswertung.",
			"keepGoing": "Weiter so",
			"nextUp": {
				"parts": [
					"Als Nächstes: ",
					""
				]
			},
			"record": "Das ist deine neue Bestzeit.",
			"offTrackLap": {
				"parts": [
					"",
					", neben der Strecke"
				]
			},
			"crossedOut": "Durchgestrichene Runden zählen nicht: neben der Strecke.",
			"columns": {
				"corner": "Kurve",
				"attempt": "Versuch",
				"result": "Ergebnis",
				"mostly": "Meistens",
				"speed": "Tempo",
				"loss": "Verlust"
			},
			"legend": "Tempo: langsamste Stelle in km/h, in Klammern der Idealwert. Verlust: gegenüber der Ideallinie.",
			"driveAgain": "Nochmal fahren",
			"tips": {
				"clean": {
					"parts": [
						"sauber gefahren"
					]
				},
				"brakeLate": {
					"parts": [
						"",
						" m zu spät gebremst"
					]
				},
				"brakeEarly": {
					"parts": [
						"",
						" m zu früh gebremst"
					]
				},
				"noBrake": {
					"parts": [
						"nicht gebremst, zu schnell in der Kurve"
					]
				},
				"tooSlow": {
					"parts": [
						"in der Kurve zu langsam"
					]
				},
				"tooFast": {
					"parts": [
						"zu schnell, dadurch nach außen getragen"
					]
				},
				"missedApex": {
					"parts": [
						"Scheitelpunkt um ",
						" m verfehlt"
					]
				},
				"offTrack": {
					"parts": [
						"neben der Strecke"
					]
				},
				"barrier": {
					"parts": [
						"an die Bande gestoßen"
					]
				},
				"lowGas": {
					"parts": [
						"auf der Geraden davor zu langsam"
					]
				}
			},
			"advice": {
				"clean": "Hier passt es. Taste dich an einen späteren Bremspunkt heran.",
				"brakeLate": "Brems früher und führ den Hebel zum Einlenken hin weich zurück.",
				"brakeEarly": "Lass das Auto länger laufen und brems dafür kräftiger.",
				"noBrake": "Brems auf der Geraden, bevor du einlenkst.",
				"tooSlow": "Lös die Bremse früher und roll mit mehr Tempo durch den Scheitelpunkt.",
				"tooFast": "Nimm vor dem Einlenken mehr Tempo heraus, dann hält das Auto die Linie.",
				"missedApex": "Schau vor dem Einlenken schon auf den blauen Scheitelpunkt.",
				"offTrack": "Fahr die Kurve erst langsamer an, bis das Auto auf der Strecke bleibt.",
				"barrier": "Fahr die Kurve langsamer an und halte eine Handbreit Abstand zur Bande.",
				"lowGas": "Geh am Kurvenausgang früher ans Gas und bleib bis zum Bremspunkt voll drauf."
			}
		},
		"signs": {
			"order": "BREMSEN, LENKEN, GAS",
			"battery": "AKKU VOLL?",
			"calm": "RUHIGE HAND GEWINNT",
			"tyres": "REIFEN WARM?",
			"glue": "KLEBEKANTE FOR THE WIN",
			"start": "START",
			"finish": "ZIEL",
			"market": "MARKT",
			"shop": [
				"OBST",
				"BROT",
				"ANGEBOT",
				"FRISCH"
			]
		},
		"spoken": {
			"left": "Links",
			"right": "Rechts",
			"unwind": "Zurücklenken",
			"lost": "Das Auto ist zu weit weggefahren. Versuch es noch einmal.",
			"gate": "Ziel knapp verfehlt. Fahr genau durch das Tor.",
			"cones": {
				"parts": [
					"",
					" Pylonen sind umgefallen. Fahr mit etwas mehr Abstand."
				]
			},
			"brakeLane": {
				"inBox": "Genau in der Box!",
				"tooShort": "Zu früh gestanden. Brems später oder sanfter.",
				"tooLong": "Zu weit gefahren. Brems früher oder kräftiger.",
				"tooSlow": "Gib vor dem Bremsen mehr Gas.",
				"noBrake": "Das Auto ist nur ausgerollt. Brems es in die Box."
			},
			"intros": {
				"rechts": "Das Auto fährt von allein. Lenke nach rechts und führe das Lenkrad dann ruhig zurück zur Mitte.",
				"links": "Jetzt links herum. Einlenken, halten, und ruhig zurück zur Mitte.",
				"zickzack": "Zwei Kurven. Zwischen den Kurven steht das Lenkrad kurz in der Mitte.",
				"kehre": "Fahr eine große Kurve, bis das Auto zu dir schaut. Fang rechtzeitig an, zurückzulenken.",
				"slalom": "Jetzt gibst du selbst Gas. Fahr langsam um die Pylonen herum.",
				"acht": "Fahr eine Acht. Nach jeder Schleife führst du das Lenkrad ruhig zurück.",
				"oval": "Fahr um das Oval, so lange du willst. Einlenken, halten, und ruhig zurück zur Mitte.",
				"rundkurs": "Fahr den Rundkurs, so lange du willst. Jede Kurve ist anders, also schau immer schon zur nächsten.",
				"bremsen": "Gib Gas und brems dann so, dass dein Auto in der Box stehen bleibt. Lenken musst du nicht."
			},
			"verdicts": {
				"clean": "Super, ganz ruhig zurückgelenkt!",
				"ok": "Gut! Fang noch ein bisschen früher an, zurückzulenken.",
				"late": "Fang früher an, zurückzulenken.",
				"missed": "Das Auto hat sich weitergedreht. Führ das Lenkrad früher zur Mitte zurück.",
				"snapped": "Lass das Lenkrad nicht zurückschnappen. Führ es langsam zur Mitte.",
				"short": "Lenk in der Kurve etwas mehr ein."
			},
			"corners": {
				"hairpin": "Haarnadel",
				"kink": "Knick",
				"infield": "Innenkehre",
				"top": "Obere Kehre",
				"fastLeft": "Schnelle Links",
				"chicaneLeft": "Schikane links",
				"chicaneRight": "Schikane rechts",
				"final": "Zielkurve",
				"sweep": "Weiter Bogen",
				"pits": "Boxenkehre",
				"ring": "Ringkehre",
				"drop": "Tropfen",
				"blue": "Blaue Kehre",
				"windows": "Fensterkurve",
				"wall": "Wandkurve",
				"bend": "Halbrechts",
				"island": "Inselkehre",
				"snail": "Schnecke",
				"slope": "Hangkehre",
				"bridge": "Brückenkehre",
				"bridgeExit": "Brückenabfahrt",
				"fence": "Zaunkehre",
				"bowl": "Kessel",
				"steepWall": "Steilwandkurve"
			},
			"tips": {
				"clean": "Sauber",
				"brakeLate": "Zu spät gebremst",
				"brakeEarly": "Zu früh gebremst",
				"noBrake": "Hier bremsen",
				"tooSlow": "Mehr Schwung mitnehmen",
				"tooFast": "Zu schnell",
				"missedApex": "Näher an den Scheitelpunkt",
				"offTrack": "Neben der Strecke",
				"barrier": "Zu nah an der Bande",
				"lowGas": "Früher ans Gas"
			}
		}
	}
}
