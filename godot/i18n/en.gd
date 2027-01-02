## Texte: Englisch. Wo ein Wert eingesetzt wird, steht der Satz in Teilen: {"parts": ["Runde ", ""]},
## mit "one" für die Einzahl. Alles unter "spoken" wird gesprochen, siehe tools/stimme/erzeugen.sh.
extends RefCounted

const DATA := {
	"name": "English",
	"locale": "en-US",
	"messages": {
		"common": {
			"track": "Track",
			"back": "Back",
			"done": "Done",
			"again": "Again",
			"go": "Go!",
			"help": "Help",
			"car": "Car",
			"language": "Language",
			"demo": {
				"parts": [
					"",
					", demo"
				]
			},
			"stars": {
				"parts": [
					"",
					" of 3 stars"
				]
			}
		},
		"pick": {
			"track": "Choose a track",
			"car": "Choose a car",
			"place": "Where do you want to drive?",
			"onroad": "Onroad",
			"offroad": "Offroad",
			"best": {
				"parts": [
					"Best lap ",
					""
				]
			},
			"bestLabel": "Best lap"
		},
		"home": {
			"update": {
				"search": "Check for updates",
				"searching": "Checking …",
				"current": {
					"parts": [
						"Version ",
						" is up to date"
					]
				},
				"failed": "That did not work. Again?",
				"found": {
					"parts": [
						"Download version ",
						""
					]
				}
			},
			"parking": "Free driving",
			"parkingHint": "Practice turns with cones",
			"race": "Race track",
			"raceHint": "Braking points and corners",
			"noRadio": "No transmitter found. Plug it in and move the steering wheel, or use the arrow keys.",
			"ready": {
				"parts": [
					"",
					" is ready. The wheel selects, the throttle confirms."
				]
			},
			"notSetUp": {
				"parts": [
					"",
					" is connected but not set up yet."
				]
			}
		},
		"profiles": {
			"title": "Who is driving?",
			"unnamed": {
				"parts": [
					"Driver ",
					""
				]
			},
			"add": "New driver",
			"rename": "Change name",
			"name": "Name",
			"hint": "Every driver has their own stars, best laps and settings. Transmitters that are set up work for everyone.",
			"remove": "Delete driver",
			"removeTitle": {
				"parts": [
					"Delete ",
					"?"
				]
			},
			"removeHint": "The stars, best laps and settings of this driver will be gone.",
			"removeYes": "Delete",
			"removeNo": "Keep",
			"stars": {
				"parts": [
					"",
					" stars"
				],
				"one": "1 star"
			}
		},
		"radio": {
			"name": "Transmitter",
			"setUp": "Set up transmitter",
			"setUpPad": {
				"parts": [
					"Set up ",
					""
				]
			},
			"connect": "Connect your transmitter",
			"connectSteps": [
				"First disconnect the battery in your RC car so it cannot drive off.",
				"Switch on the transmitter and connect it with a USB data cable. If it asks for a mode, choose “Joystick” or “Game controller”.",
				"Then move the steering wheel briefly. Only then does the system release the transmitter."
			],
			"noThrottle": "There is no signal from the throttle. Is the throttle lock on? Disconnect the car battery first, then release the lock on the transmitter.",
			"steps": {
				"neutral": "Center",
				"left": "Left",
				"right": "Right",
				"full": "Throttle",
				"brake": "Brake"
			},
			"neutral": "Hold the transmitter still. Leave the wheel and trigger centered.",
			"left": "Turn the wheel all the way left and hold it there.",
			"right": "Turn the wheel all the way right and hold it there.",
			"full": "Pull the trigger all the way and hold it.",
			"brake": "Push the trigger all the way forward to brake and hold it.",
			"done": "All set up."
		},
		"sound": {
			"title": "Sound",
			"all": "All sound",
			"voice": "Voice",
			"signals": "Signal tones",
			"car": "Driving sounds",
			"hints": {
				"all": "Switches everything on or off, also with the M key",
				"voice": "Spoken hints",
				"signals": "Beeps for steering and braking, stars and laps",
				"car": "Motor, tires and falling cones"
			},
			"on": "On",
			"off": "Off"
		},
		"expo": {
			"title": "Expo and EPA",
			"scope": "Applies to",
			"allCars": "All cars",
			"allCarsHint": "Cars without their own values",
			"own": "Own values",
			"shared": "Still like all cars",
			"reset": "Same as all cars",
			"pickCar": "For which car?",
			"lead": "Expo makes the steering finer around center.",
			"expo": "Expo",
			"epaLead": "EPA limits how far steering, throttle and brake can go. With too little steering, tight turns no longer work.",
			"epaLeft": "EPA left",
			"epaRight": "EPA right",
			"epaGas": "EPA throttle",
			"epaBrake": "EPA brake",
			"epaPedals": "Less throttle makes the car slower, less brake makes the braking distance longer. The braking points adapt.",
			"edit": "The throttle opens a value, the steering wheel changes it, the throttle confirms.",
			"less": "Less",
			"more": "More",
			"off": "No expo: the front wheels follow the steering wheel evenly.",
			"effect": {
				"parts": [
					"Half a turn of the wheel gives ",
					"% steering instead of 50%."
				]
			},
			"note": {
				"parts": [
					"Applies to ",
					" and is saved right away. If your transmitter already has expo, set it to 0 there, otherwise it counts twice."
				]
			},
			"graph": "Curve: front wheel angle for each steering wheel position",
			"wheelLeft": "Wheel left",
			"wheelRight": "Wheel right",
			"tyresLeft": "Car steers left",
			"tyresRight": "Car steers right"
		},
		"controls": {
			"title": "Controls",
			"radio": "Transmitter",
			"keyboard": "Keyboard",
			"driving": "While driving",
			"menus": "In the menus",
			"space": "Space bar",
			"or": "or",
			"rows": {
				"steer": [
					"Steer",
					"turn the wheel"
				],
				"throttle": [
					"Throttle",
					"pull the trigger"
				],
				"brake": [
					"Brake, then reverse",
					"push the trigger"
				],
				"pause": [
					"Pause",
					"button, or stop and brake for 3 seconds"
				],
				"marshal": [
					"Marshal puts the car back",
					"button, if the car is stuck"
				],
				"restart": [
					"Restart",
					"in the pause menu"
				],
				"camera": [
					"Change view",
					"in the pause menu"
				],
				"sound": [
					"Sound on or off",
					"in the “Sound” menu"
				],
				"select": [
					"Select",
					"turn the wheel"
				],
				"confirm": [
					"Confirm",
					"pull the trigger"
				],
				"back": [
					"Back",
					"push the trigger"
				]
			}
		},
		"hud": {
			"demo": "Show me",
			"camera": "Change view",
			"menu": "Menu",
			"pause": "Pause",
			"resume": "Continue",
			"pauseHint": "Button on the transmitter: pause",
			"brakeIn": "Brake in",
			"restart": "Restart",
			"exit": "Quit",
			"key": {
				"parts": [
					"",
					" key"
				]
			},
			"brake": "Brake",
			"wheel": "Steering wheel position"
		},
		"parking": {
			"help": {
				"full": {
					"name": "Lots of help",
					"hint": "Colored path, target mark on the wheel, sounds and voice"
				},
				"some": {
					"name": "Some help",
					"hint": "Green line and a sound for steering back"
				},
				"none": {
					"name": "On my own",
					"hint": "Just the cones"
				}
			},
			"free": "Drive without an exercise",
			"freeLot": "Parking lot",
			"freeLotHint": "Lots of space and a few cones",
			"freeGo": "Start driving",
			"demo": "Watch the wheel: turn in, hold, ease back to center.",
			"pullToStart": "Pull the trigger to start.",
			"steerLeft": "Steer left",
			"steerRight": "Steer right",
			"unwind": "Back to center",
			"next": "Next exercise",
			"lessHelp": "With less help",
			"choose": "All exercises",
			"traceLegend": "The wheel was still turned here.",
			"endless": "Endless",
			"loopStart": "Pull the trigger. To stop, use a button on your transmitter, or stop and brake for 3 seconds.",
			"exercises": "Exercises",
			"around": {
				"left": "to the left",
				"right": "to the right"
			},
			"brakeMiss": {
				"parts": [
					"",
					" m from the center"
				]
			},
			"release": "Let go of the trigger to go on.",
			"brakeHits": {
				"parts": [
					"",
					" of ",
					" in the box"
				]
			},
			"lessons": {
				"rechts": "Right turn",
				"links": "Left turn",
				"zickzack": "First right, then left",
				"kehre": "Turn around and come back",
				"slalom": "Slalom",
				"acht": "The big figure eight",
				"oval": "Oval",
				"rundkurs": "Little circuit",
				"bremsen": "Stop on the mark"
			}
		},
		"race": {
			"help": {
				"full": {
					"name": "Guided",
					"hint": "Colored racing line, brake boards, countdown and voice"
				},
				"some": {
					"name": "Braking points",
					"hint": "Brake boards and apexes, one sound for braking"
				},
				"none": {
					"name": "Free",
					"hint": "No help, only the review afterwards"
				}
			},
			"tracks": {
				"club": "Club track",
				"hall": "Carpet track",
				"carpetOffroad": "Carpet off-road",
				"clay": "Clay track",
				"arena": "Sports hall",
				"hangar": "Hangar"
			},
			"trackHints": {
				"club": "Outdoors, asphalt, 126 m",
				"hall": "Indoors, lots of grip, tight lanes",
				"carpetOffroad": "Carpet, ramps, over and under, 93 m",
				"clay": "Outdoors, clay, jumps and a bridge, 104 m",
				"arena": "Carpet, wooden ramps and a wall ride, 146 m",
				"hangar": "Carpet, twin jumps and a wall ride, 141 m"
			},
			"cars": {
				"trainer": {
					"name": "Practice car",
					"hint": "Nice and slow, up to 13 km/h"
				},
				"stock": {
					"name": "Cup coupe",
					"hint": "Beginner class, up to 29 km/h"
				},
				"club": {
					"name": "Prototype",
					"hint": "Light and fast, up to 47 km/h"
				},
				"buggyClassic": {
					"name": "Classic buggy",
					"hint": "Rear-wheel drive, up to 28 km/h"
				},
				"buggy4wd": {
					"name": "4WD buggy",
					"hint": "Up to 47 km/h"
				},
				"monsterVan": {
					"name": "Monster van",
					"hint": "Fat tyres, wheelies and wobbles"
				}
			},
			"fiveLaps": "Drive 5 laps",
			"best": "Best lap with this car",
			"ideal": "Ideal lap with this car",
			"drillTitle": "Practice a single corner",
			"drill": {
				"parts": [
					"Practice: ",
					""
				]
			},
			"map": "Track map with numbered corners",
			"readyLap": "Pull the trigger to start the lap.",
			"readyDrill": "Pull the trigger. The car is already rolling toward the corner.",
			"reset": "Car reset. This lap does not count.",
			"callMarshal": "Space bar or a button on your transmitter: the marshal puts your car back.",
			"lap": "Lap",
			"lapDone": {
				"parts": [
					"Lap ",
					""
				]
			},
			"lapInvalid": {
				"parts": [
					"Lap ",
					", does not count: off track"
				]
			},
			"lapOf": {
				"parts": [
					"Lap ",
					" of ",
					""
				]
			},
			"tryOf": {
				"parts": [
					"Try ",
					" of ",
					""
				]
			},
			"bestLap": "Best lap",
			"noCleanLap": "No clean lap yet",
			"empty": "Drive through at least one full corner to see your review here.",
			"keepGoing": "Keep it up",
			"nextUp": {
				"parts": [
					"Next up: ",
					""
				]
			},
			"record": "That is your new best lap.",
			"offTrackLap": {
				"parts": [
					"",
					", off track"
				]
			},
			"crossedOut": "Crossed-out laps do not count: off the track.",
			"columns": {
				"corner": "Corner",
				"attempt": "Try",
				"result": "Result",
				"mostly": "Mostly",
				"speed": "Speed",
				"loss": "Loss"
			},
			"legend": "Speed: slowest point in km/h, ideal value in brackets. Loss: compared with the racing line.",
			"driveAgain": "Drive again",
			"tips": {
				"clean": {
					"parts": [
						"clean"
					]
				},
				"brakeLate": {
					"parts": [
						"braked ",
						" m too late"
					]
				},
				"brakeEarly": {
					"parts": [
						"braked ",
						" m too early"
					]
				},
				"noBrake": {
					"parts": [
						"did not brake, too fast in the corner"
					]
				},
				"tooSlow": {
					"parts": [
						"too slow in the corner"
					]
				},
				"tooFast": {
					"parts": [
						"too fast, so the car ran wide"
					]
				},
				"missedApex": {
					"parts": [
						"missed the apex by ",
						" m"
					]
				},
				"offTrack": {
					"parts": [
						"off track"
					]
				},
				"barrier": {
					"parts": [
						"hit the barrier"
					]
				},
				"lowGas": {
					"parts": [
						"too slow on the straight before it"
					]
				}
			},
			"advice": {
				"clean": "This one works. Try moving your braking point a little later.",
				"brakeLate": "Brake earlier and release the trigger smoothly as you turn in.",
				"brakeEarly": "Let the car run longer, then brake harder.",
				"noBrake": "Brake on the straight before you turn in.",
				"tooSlow": "Release the brake earlier and carry more speed through the apex.",
				"tooFast": "Slow down more before you turn in, then the car holds its line.",
				"missedApex": "Look at the blue apex before you turn in.",
				"offTrack": "Enter the corner more slowly until the car stays on the track.",
				"barrier": "Enter the corner more slowly and leave a hand’s width to the barrier.",
				"lowGas": "Get on the throttle earlier at the exit and stay flat out until the braking point."
			}
		},
		"signs": {
			"order": "BRAKE, STEER, GAS",
			"battery": "BATTERY FULL?",
			"calm": "SLOW HANDS, FAST CAR",
			"tyres": "TIRES WARM?",
			"glue": "GLUED SIDEWALLS FOR THE WIN",
			"start": "START",
			"finish": "FINISH",
			"market": "MARKET",
			"shop": [
				"FRUIT",
				"BREAD",
				"SALE",
				"FRESH"
			]
		},
		"spoken": {
			"left": "Left",
			"right": "Right",
			"unwind": "Steer back",
			"lost": "The car went too far away. Try again.",
			"gate": "You just missed the finish. Drive right through the gate.",
			"cones": {
				"parts": [
					"",
					" cones fell over. Leave a little more space."
				]
			},
			"brakeLane": {
				"inBox": "Right in the box!",
				"tooShort": "Stopped too early. Brake later or more gently.",
				"tooLong": "Too far. Brake earlier or harder.",
				"tooSlow": "Use more throttle before you brake.",
				"noBrake": "The car just rolled to a stop. Use the brake."
			},
			"intros": {
				"rechts": "The car drives by itself. Steer right, then gently guide the wheel back to the center.",
				"links": "Now to the left. Turn in, hold, and gently back to the center.",
				"zickzack": "Two turns. Between them, the wheel is in the center for a moment.",
				"kehre": "Drive one big turn until the car faces you. Start steering back in time.",
				"slalom": "Now you control the speed. Drive slowly around the cones.",
				"acht": "Drive a figure eight. After each loop, gently guide the wheel back.",
				"oval": "Drive around the oval as long as you like. Turn in, hold, and calmly back to center.",
				"rundkurs": "Drive the circuit as long as you like. Every corner is different, so always look ahead to the next one.",
				"bremsen": "Accelerate, then brake so that your car stops in the box. You do not have to steer."
			},
			"verdicts": {
				"clean": "Great, you steered back really smoothly!",
				"ok": "Good! Start steering back a little earlier.",
				"late": "Start steering back earlier.",
				"missed": "The car kept turning. Guide the wheel back to the center earlier.",
				"snapped": "Do not let the wheel snap back. Guide it slowly to the center.",
				"short": "Steer a little more in the turn."
			},
			"corners": {
				"hairpin": "Hairpin",
				"kink": "Kink",
				"infield": "Infield turn",
				"top": "Top turn",
				"fastLeft": "Fast left",
				"chicaneLeft": "Chicane left",
				"chicaneRight": "Chicane right",
				"final": "Final corner",
				"sweep": "Wide sweep",
				"pits": "Pit hairpin",
				"ring": "Ring hairpin",
				"drop": "Teardrop",
				"blue": "Blue hairpin",
				"windows": "Window corner",
				"wall": "Far corner",
				"bend": "Half right",
				"island": "Island hairpin",
				"snail": "The snail",
				"slope": "Hillside hairpin",
				"bridge": "Bridge hairpin",
				"bridgeExit": "Bridge exit",
				"fence": "Fence hairpin",
				"bowl": "The bowl",
				"steepWall": "Steep wall corner"
			},
			"tips": {
				"clean": "Clean",
				"brakeLate": "Braked too late",
				"brakeEarly": "Braked too early",
				"noBrake": "Brake here",
				"tooSlow": "Carry more speed",
				"tooFast": "Too fast",
				"missedApex": "Closer to the apex",
				"offTrack": "Off track",
				"barrier": "Hit the barrier",
				"lowGas": "Throttle earlier"
			}
		}
	}
}
