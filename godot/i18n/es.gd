## Texte: Spanisch. Wo ein Wert eingesetzt wird, steht der Satz in Teilen: {"parts": ["Runde ", ""]},
## mit "one" für die Einzahl. Alles unter "spoken" wird gesprochen, siehe tools/stimme/erzeugen.sh.
extends RefCounted

const DATA := {
	"name": "Español",
	"locale": "es-ES",
	"messages": {
		"common": {
			"track": "Pista",
			"back": "Atrás",
			"done": "Listo",
			"again": "Otra vez",
			"go": "¡Ya!",
			"help": "Ayuda",
			"car": "Coche",
			"language": "Idioma",
			"demo": {
				"parts": [
					"",
					", demostración"
				]
			},
			"stars": {
				"parts": [
					"",
					" de 3 estrellas"
				]
			}
		},
		"pick": {
			"track": "Elegir circuito",
			"car": "Elegir coche",
			"place": "¿Dónde quieres conducir?",
			"onroad": "Onroad",
			"offroad": "Offroad",
			"best": {
				"parts": [
					"Mejor vuelta ",
					""
				]
			},
			"bestLabel": "Mejor vuelta"
		},
		"home": {
			"update": {
				"search": "Buscar actualizaciones",
				"searching": "Buscando …",
				"current": {
					"parts": [
						"La versión ",
						" está al día"
					]
				},
				"failed": "No ha funcionado. ¿Otra vez?",
				"found": {
					"parts": [
						"Descargar la versión ",
						""
					]
				}
			},
			"parking": "Conducción libre",
			"parkingHint": "Practicar curvas con conos",
			"race": "Circuito",
			"raceHint": "Puntos de frenada y curvas",
			"noRadio": "No se detecta ninguna emisora. Conéctala y mueve el volante, o usa las flechas del teclado.",
			"ready": {
				"parts": [
					"",
					" está lista. El volante elige, el gas confirma."
				]
			},
			"notSetUp": {
				"parts": [
					"",
					" está conectada, pero aún sin configurar."
				]
			}
		},
		"profiles": {
			"title": "¿Quién conduce?",
			"unnamed": {
				"parts": [
					"Piloto ",
					""
				]
			},
			"add": "Nuevo piloto",
			"rename": "Cambiar nombre",
			"name": "Nombre",
			"hint": "Cada piloto tiene sus estrellas, sus mejores vueltas y sus ajustes. Las emisoras configuradas sirven para todos.",
			"remove": "Borrar piloto",
			"removeTitle": {
				"parts": [
					"¿Borrar a ",
					"?"
				]
			},
			"removeHint": "Se perderán las estrellas, las mejores vueltas y los ajustes de este piloto.",
			"removeYes": "Borrar",
			"removeNo": "Conservar",
			"stars": {
				"parts": [
					"",
					" estrellas"
				],
				"one": "1 estrella"
			}
		},
		"radio": {
			"name": "Emisora",
			"setUp": "Configurar emisora",
			"setUpPad": {
				"parts": [
					"Configurar ",
					""
				]
			},
			"connect": "Conectar la emisora",
			"connectSteps": [
				"Primero desconecta la batería de tu coche RC para que no arranque.",
				"Enciende la emisora y conéctala con un cable USB de datos. Si pide un modo, elige «Joystick» o «Game controller».",
				"Después mueve un momento el volante. Solo entonces el sistema reconoce la emisora."
			],
			"noThrottle": "No llega señal del gatillo. ¿Está activo el bloqueo del gas? Desconecta primero la batería del coche y luego quita el bloqueo en la emisora.",
			"steps": {
				"neutral": "Centro",
				"left": "Izquierda",
				"right": "Derecha",
				"full": "Gas",
				"brake": "Freno"
			},
			"neutral": "Mantén quieta la emisora. Volante y gatillo se quedan en el centro.",
			"left": "Gira el volante a tope a la izquierda y mantenlo ahí.",
			"right": "Gira el volante a tope a la derecha y mantenlo ahí.",
			"full": "Aprieta el gatillo a fondo y mantenlo.",
			"brake": "Empuja el gatillo a fondo hacia delante para frenar y mantenlo.",
			"done": "Configuración terminada."
		},
		"sound": {
			"title": "Sonido",
			"all": "Todo el sonido",
			"voice": "Voz",
			"signals": "Tonos de aviso",
			"car": "Sonidos de conducción",
			"hints": {
				"all": "Activa o apaga todo, también con la tecla M",
				"voice": "Avisos hablados",
				"signals": "Pitidos para girar y frenar, estrellas y vueltas",
				"car": "Motor, ruedas y conos caídos"
			},
			"on": "Sí",
			"off": "No"
		},
		"expo": {
			"title": "Expo y EPA",
			"scope": "Vale para",
			"allCars": "Todos los coches",
			"allCarsHint": "Coches sin valores propios",
			"own": "Valores propios",
			"shared": "Aún como todos los coches",
			"reset": "Como todos los coches",
			"pickCar": "¿Para qué coche?",
			"lead": "El expo hace la dirección más fina cerca del centro.",
			"expo": "Expo",
			"epaLead": "El EPA limita hasta dónde llegan la dirección, el gas y el freno. Con muy poco giro, las curvas cerradas ya no salen.",
			"epaLeft": "EPA izquierda",
			"epaRight": "EPA derecha",
			"epaGas": "EPA gas",
			"epaBrake": "EPA freno",
			"epaPedals": "Con menos gas el coche va más lento, con menos freno la frenada es más larga. Los puntos de frenada se adaptan.",
			"edit": "El gas abre un valor, el volante lo cambia, el gas lo confirma.",
			"less": "Menos",
			"more": "Más",
			"off": "Sin expo: las ruedas siguen al volante de forma uniforme.",
			"effect": {
				"parts": [
					"Con el volante a medio giro, las ruedas giran un ",
					" % en lugar del 50 %."
				]
			},
			"note": {
				"parts": [
					"Vale para ",
					" y se guarda al momento. Si la emisora ya tiene expo, ponlo ahí a 0; si no, cuenta dos veces."
				]
			},
			"graph": "Curva: giro de las ruedas según la posición del volante",
			"wheelLeft": "Volante izquierda",
			"wheelRight": "Volante derecha",
			"tyresLeft": "Ruedas izquierda",
			"tyresRight": "Ruedas derecha"
		},
		"controls": {
			"title": "Controles",
			"radio": "Emisora",
			"keyboard": "Teclado",
			"driving": "Al conducir",
			"menus": "En los menús",
			"space": "Espacio",
			"or": "o",
			"rows": {
				"steer": [
					"Girar",
					"mover el volante"
				],
				"throttle": [
					"Dar gas",
					"apretar el gatillo"
				],
				"brake": [
					"Frenar, luego marcha atrás",
					"empujar el gatillo"
				],
				"pause": [
					"Pausa",
					"botón, o frenar 3 segundos parado"
				],
				"marshal": [
					"El ayudante recoloca el coche",
					"botón, si el coche no avanza"
				],
				"restart": [
					"Reiniciar",
					"en la pausa"
				],
				"camera": [
					"Cambiar vista",
					"en la pausa"
				],
				"sound": [
					"Sonido sí o no",
					"en el menú «Sonido»"
				],
				"select": [
					"Elegir",
					"mover el volante"
				],
				"confirm": [
					"Confirmar",
					"apretar el gatillo"
				],
				"back": [
					"Atrás",
					"empujar el gatillo"
				]
			}
		},
		"hud": {
			"demo": "Enséñame",
			"camera": "Cambiar vista",
			"menu": "Menú",
			"pause": "Pausa",
			"resume": "Continuar",
			"pauseHint": "Botón de la emisora: pausa",
			"brakeIn": "Frena en",
			"restart": "Reiniciar",
			"exit": "Salir",
			"key": {
				"parts": [
					"Tecla ",
					""
				]
			},
			"brake": "Frena",
			"wheel": "Posición del volante"
		},
		"parking": {
			"help": {
				"full": {
					"name": "Mucha ayuda",
					"hint": "Banda de color, marca en el volante, sonidos y voz"
				},
				"some": {
					"name": "Algo de ayuda",
					"hint": "Línea verde y sonido para enderezar"
				},
				"none": {
					"name": "Sin ayuda",
					"hint": "Solo los conos"
				}
			},
			"free": "Conducir sin ejercicio",
			"freeLot": "Aparcamiento",
			"freeLotHint": "Mucho espacio y unos conos",
			"freeGo": "Salir a rodar",
			"demo": "Mira el volante: girar, mantener y volver con calma al centro.",
			"pullToStart": "Aprieta el gatillo para empezar.",
			"steerLeft": "Gira a la izquierda",
			"steerRight": "Gira a la derecha",
			"unwind": "Vuelve al centro",
			"next": "Siguiente ejercicio",
			"lessHelp": "Con menos ayuda",
			"choose": "Todos los ejercicios",
			"traceLegend": "Aquí el volante aún estaba girado.",
			"endless": "Sin fin",
			"loopStart": "Aprieta el gatillo. Para parar: botón de la emisora, o frena 3 segundos parado.",
			"exercises": "Ejercicios",
			"around": {
				"left": "hacia la izquierda",
				"right": "hacia la derecha"
			},
			"brakeMiss": {
				"parts": [
					"a ",
					" m del centro"
				]
			},
			"release": "Suelta el gatillo para seguir.",
			"brakeHits": {
				"parts": [
					"",
					" de ",
					" veces en la zona"
				]
			},
			"lessons": {
				"rechts": "Curva a la derecha",
				"links": "Curva a la izquierda",
				"zickzack": "Primero derecha, luego izquierda",
				"kehre": "Media vuelta y regreso",
				"slalom": "Eslalon",
				"acht": "El gran ocho",
				"oval": "Óvalo",
				"rundkurs": "Circuito pequeño",
				"bremsen": "Frenar en el punto justo"
			}
		},
		"race": {
			"help": {
				"full": {
					"name": "Guiado",
					"hint": "Trazada en color, paneles de frenada, cuenta atrás y voz"
				},
				"some": {
					"name": "Puntos de frenada",
					"hint": "Paneles de frenada y vértices, un sonido para frenar"
				},
				"none": {
					"name": "Libre",
					"hint": "Sin ayuda, solo el análisis al final"
				}
			},
			"tracks": {
				"club": "Circuito del club",
				"hall": "Pista de moqueta",
				"carpetOffroad": "Todoterreno en moqueta",
				"clay": "Pista de tierra",
				"arena": "Polideportivo",
				"hangar": "Hangar"
			},
			"trackHints": {
				"club": "Al aire libre, asfalto, 126 m",
				"hall": "En pabellón, mucho agarre, calles estrechas",
				"carpetOffroad": "Moqueta, rampas, por encima y por debajo, 93 m",
				"clay": "Al aire libre, tierra, saltos y puente, 104 m",
				"arena": "Moqueta, rampas de madera y pared curva, 146 m",
				"hangar": "Moqueta, doble salto y pared curva, 141 m"
			},
			"cars": {
				"trainer": {
					"name": "Coche de prácticas",
					"hint": "Muy tranquilo, hasta 13 km/h"
				},
				"stock": {
					"name": "Coupé Cup",
					"hint": "Clase inicial, hasta 29 km/h"
				},
				"club": {
					"name": "Prototipo",
					"hint": "Ligero y rápido, hasta 47 km/h"
				},
				"buggyClassic": {
					"name": "Buggy clásico",
					"hint": "Tracción trasera, hasta 28 km/h"
				},
				"buggy4wd": {
					"name": "Buggy 4x4",
					"hint": "Hasta 47 km/h"
				},
				"monsterVan": {
					"name": "Furgoneta monster",
					"hint": "Ruedas gordas, hace caballitos y se balancea"
				}
			},
			"fiveLaps": "Dar 5 vueltas",
			"best": "Mejor vuelta con este coche",
			"ideal": "Vuelta ideal con este coche",
			"drillTitle": "Practicar una sola curva",
			"drill": {
				"parts": [
					"Practicar: ",
					""
				]
			},
			"map": "Plano del circuito con curvas numeradas",
			"readyLap": "Aprieta el gatillo para empezar la vuelta.",
			"readyDrill": "Aprieta el gatillo. El coche ya rueda hacia la curva.",
			"reset": "Coche recolocado. Esta vuelta no cuenta.",
			"callMarshal": "Barra espaciadora o botón de la emisora: el ayudante recoloca tu coche.",
			"lap": "Vuelta",
			"lapDone": {
				"parts": [
					"Vuelta ",
					""
				]
			},
			"lapInvalid": {
				"parts": [
					"Vuelta ",
					", no cuenta: fuera de pista"
				]
			},
			"lapOf": {
				"parts": [
					"Vuelta ",
					" de ",
					""
				]
			},
			"tryOf": {
				"parts": [
					"Intento ",
					" de ",
					""
				]
			},
			"bestLap": "Mejor vuelta",
			"noCleanLap": "Aún no hay vuelta limpia",
			"empty": "Completa al menos una curva para ver aquí tu análisis.",
			"keepGoing": "Sigue así",
			"nextUp": {
				"parts": [
					"Lo siguiente: ",
					""
				]
			},
			"record": "Es tu nueva mejor vuelta.",
			"offTrackLap": {
				"parts": [
					"",
					", fuera de pista"
				]
			},
			"crossedOut": "Las vueltas tachadas no cuentan: fuera de la pista.",
			"columns": {
				"corner": "Curva",
				"attempt": "Intento",
				"result": "Resultado",
				"mostly": "Casi siempre",
				"speed": "Velocidad",
				"loss": "Pérdida"
			},
			"legend": "Velocidad: punto más lento en km/h, valor ideal entre paréntesis. Pérdida: respecto a la trazada ideal.",
			"driveAgain": "Conducir otra vez",
			"tips": {
				"clean": {
					"parts": [
						"limpio"
					]
				},
				"brakeLate": {
					"parts": [
						"frenaste ",
						" m tarde"
					]
				},
				"brakeEarly": {
					"parts": [
						"frenaste ",
						" m pronto"
					]
				},
				"noBrake": {
					"parts": [
						"sin frenar, demasiado rápido en la curva"
					]
				},
				"tooSlow": {
					"parts": [
						"demasiado lento en la curva"
					]
				},
				"tooFast": {
					"parts": [
						"demasiado rápido, el coche se abrió"
					]
				},
				"missedApex": {
					"parts": [
						"vértice fallado por ",
						" m"
					]
				},
				"offTrack": {
					"parts": [
						"fuera de pista"
					]
				},
				"barrier": {
					"parts": [
						"choque con la barrera"
					]
				},
				"lowGas": {
					"parts": [
						"demasiado lento en la recta anterior"
					]
				}
			},
			"advice": {
				"clean": "Esta curva está bien. Prueba a frenar un poco más tarde.",
				"brakeLate": "Frena antes y suelta el gatillo con suavidad al empezar a girar.",
				"brakeEarly": "Deja correr más el coche y frena después con más fuerza.",
				"noBrake": "Frena en la recta, antes de girar.",
				"tooSlow": "Suelta antes el freno y pasa por el vértice con más velocidad.",
				"tooFast": "Baja más la velocidad antes de girar y el coche mantendrá la trazada.",
				"missedApex": "Mira el vértice azul antes de girar.",
				"offTrack": "Entra más despacio en la curva hasta que el coche se quede en la pista.",
				"barrier": "Entra más despacio en la curva y deja un palmo hasta la barrera.",
				"lowGas": "Acelera antes a la salida y sigue a fondo hasta el punto de frenada."
			}
		},
		"signs": {
			"order": "FRENAR, GIRAR, GAS",
			"battery": "¿BATERÍA LLENA?",
			"calm": "MANOS TRANQUILAS GANAN",
			"tyres": "¿RUEDAS CALIENTES?",
			"glue": "FLANCOS PEGADOS Y A GANAR",
			"start": "SALIDA",
			"finish": "META",
			"market": "MERCADO",
			"shop": [
				"FRUTA",
				"PAN",
				"OFERTA",
				"FRESCO"
			]
		},
		"spoken": {
			"left": "Izquierda",
			"right": "Derecha",
			"unwind": "Endereza",
			"lost": "El coche se ha ido demasiado lejos. Inténtalo otra vez.",
			"gate": "Casi llegas a la meta. Pasa justo entre los dos conos.",
			"cones": {
				"parts": [
					"",
					" conos se han caído. Deja un poco más de distancia."
				]
			},
			"brakeLane": {
				"inBox": "¡Justo en la zona!",
				"tooShort": "Has parado demasiado pronto. Frena más tarde o más suave.",
				"tooLong": "Demasiado lejos. Frena antes o más fuerte.",
				"tooSlow": "Acelera más antes de frenar.",
				"noBrake": "El coche solo ha rodado hasta parar. Usa el freno."
			},
			"intros": {
				"rechts": "El coche va solo. Gira a la derecha y luego lleva el volante con calma al centro.",
				"links": "Ahora a la izquierda. Gira, mantén, y vuelve con calma al centro.",
				"zickzack": "Dos curvas. Entre las curvas, el volante está un momento en el centro.",
				"kehre": "Haz una curva grande hasta que el coche te mire. Empieza a enderezar a tiempo.",
				"slalom": "Ahora aceleras tú. Conduce despacio alrededor de los conos.",
				"acht": "Dibuja un ocho. Después de cada vuelta, lleva el volante con calma al centro.",
				"oval": "Da vueltas al óvalo todo el tiempo que quieras. Gira, mantén y vuelve con calma al centro.",
				"rundkurs": "Da vueltas al circuito todo el tiempo que quieras. Cada curva es distinta, así que mira siempre ya a la siguiente.",
				"bremsen": "Acelera y luego frena para que tu coche pare dentro de la zona. No tienes que girar el volante."
			},
			"verdicts": {
				"clean": "¡Genial, has enderezado con mucha calma!",
				"ok": "¡Bien! Empieza a enderezar un poquito antes.",
				"late": "Empieza a enderezar antes.",
				"missed": "El coche ha seguido girando. Lleva antes el volante al centro.",
				"snapped": "No dejes que el volante vuelva de golpe. Llévalo despacio al centro.",
				"short": "Gira un poco más en la curva."
			},
			"corners": {
				"hairpin": "Horquilla",
				"kink": "Quiebro",
				"infield": "Curva interior",
				"top": "Curva de arriba",
				"fastLeft": "Izquierda rápida",
				"chicaneLeft": "Chicane izquierda",
				"chicaneRight": "Chicane derecha",
				"final": "Última curva",
				"sweep": "Curva amplia",
				"pits": "Horquilla de boxes",
				"ring": "Horquilla del anillo",
				"drop": "La gota",
				"blue": "Horquilla azul",
				"windows": "Curva de las ventanas",
				"wall": "Curva del muro",
				"bend": "Media derecha",
				"island": "Horquilla de la isla",
				"snail": "El caracol",
				"slope": "Horquilla de la ladera",
				"bridge": "Horquilla del puente",
				"bridgeExit": "Salida del puente",
				"fence": "Horquilla de la valla",
				"bowl": "La hondonada",
				"steepWall": "Curva del muro inclinado"
			},
			"tips": {
				"clean": "Limpio",
				"brakeLate": "Frenaste tarde",
				"brakeEarly": "Frenaste pronto",
				"noBrake": "Frena aquí",
				"tooSlow": "Lleva más velocidad",
				"tooFast": "Demasiado rápido",
				"missedApex": "Más cerca del vértice",
				"offTrack": "Fuera de pista",
				"barrier": "Tocaste la barrera",
				"lowGas": "Acelera antes"
			}
		}
	}
}
