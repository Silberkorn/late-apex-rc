## Texte: Französisch. Wo ein Wert eingesetzt wird, steht der Satz in Teilen: {"parts": ["Runde ", ""]},
## mit "one" für die Einzahl. Alles unter "spoken" wird gesprochen, siehe tools/stimme/erzeugen.sh.
extends RefCounted

const DATA := {
	"name": "Français",
	"locale": "fr-FR",
	"messages": {
		"common": {
			"track": "Piste",
			"back": "Retour",
			"done": "Terminé",
			"again": "Encore",
			"go": "Partez !",
			"help": "Aide",
			"car": "Voiture",
			"language": "Langue",
			"demo": {
				"parts": [
					"",
					", démonstration"
				]
			},
			"stars": {
				"parts": [
					"",
					" étoiles sur 3"
				]
			}
		},
		"pick": {
			"track": "Choisir un circuit",
			"car": "Choisir une voiture",
			"place": "Où veux-tu rouler ?",
			"onroad": "Onroad",
			"offroad": "Offroad",
			"best": {
				"parts": [
					"Meilleur tour ",
					""
				]
			},
			"bestLabel": "Meilleur tour"
		},
		"home": {
			"update": {
				"search": "Chercher une mise à jour",
				"searching": "Recherche …",
				"current": {
					"parts": [
						"La version ",
						" est à jour"
					]
				},
				"failed": "Ça n’a pas marché. Encore ?",
				"found": {
					"parts": [
						"Télécharger la version ",
						""
					]
				}
			},
			"parking": "Conduite libre",
			"parkingHint": "S’exercer aux virages avec des cônes",
			"race": "Circuit",
			"raceHint": "Points de freinage et virages",
			"noRadio": "Aucune radiocommande détectée. Branche-la et bouge le volant, ou utilise les flèches du clavier.",
			"ready": {
				"parts": [
					"",
					" est prête. Le volant choisit, les gaz confirment."
				]
			},
			"notSetUp": {
				"parts": [
					"",
					" est branchée, mais pas encore réglée."
				]
			}
		},
		"profiles": {
			"title": "Qui conduit ?",
			"unnamed": {
				"parts": [
					"Pilote ",
					""
				]
			},
			"add": "Nouveau pilote",
			"rename": "Changer le nom",
			"name": "Nom",
			"hint": "Chaque pilote a ses étoiles, ses meilleurs tours et ses réglages. Les radiocommandes réglées servent à tous.",
			"remove": "Supprimer le pilote",
			"removeTitle": {
				"parts": [
					"Supprimer ",
					" ?"
				]
			},
			"removeHint": "Les étoiles, les meilleurs tours et les réglages de ce pilote seront perdus.",
			"removeYes": "Supprimer",
			"removeNo": "Garder",
			"stars": {
				"parts": [
					"",
					" étoiles"
				],
				"one": "1 étoile"
			}
		},
		"radio": {
			"name": "Radiocommande",
			"setUp": "Régler la radiocommande",
			"setUpPad": {
				"parts": [
					"Régler ",
					""
				]
			},
			"connect": "Brancher la radiocommande",
			"connectSteps": [
				"Débranche d’abord la batterie de ta voiture RC pour qu’elle ne démarre pas.",
				"Allume la radiocommande et relie-la avec un câble USB de données. Si elle demande un mode, choisis « Joystick » ou « Game controller ».",
				"Bouge ensuite brièvement le volant. C’est seulement là que le système reconnaît la radiocommande."
			],
			"noThrottle": "Aucun signal ne vient de la gâchette. Le blocage des gaz est-il actif ? Débranche d’abord la batterie de la voiture, puis enlève le blocage sur la radiocommande.",
			"steps": {
				"neutral": "Centre",
				"left": "Gauche",
				"right": "Droite",
				"full": "Gaz",
				"brake": "Frein"
			},
			"neutral": "Ne bouge plus la radiocommande. Volant et gâchette restent au centre.",
			"left": "Tourne le volant à fond à gauche et garde-le là.",
			"right": "Tourne le volant à fond à droite et garde-le là.",
			"full": "Tire la gâchette à fond et tiens-la.",
			"brake": "Pousse la gâchette à fond vers l’avant pour freiner et tiens-la.",
			"done": "Réglage terminé."
		},
		"sound": {
			"title": "Son",
			"all": "Tout le son",
			"voice": "Voix",
			"signals": "Signaux sonores",
			"car": "Bruits de conduite",
			"hints": {
				"all": "Active ou coupe tout, aussi avec la touche M",
				"voice": "Conseils parlés",
				"signals": "Bips pour braquer et freiner, étoiles et tours",
				"car": "Moteur, pneus et cônes renversés"
			},
			"on": "Oui",
			"off": "Non"
		},
		"expo": {
			"title": "Expo et EPA",
			"scope": "Valable pour",
			"allCars": "Toutes les voitures",
			"allCarsHint": "Voitures sans réglage propre",
			"own": "Réglage propre",
			"shared": "Encore comme toutes les voitures",
			"reset": "Comme toutes les voitures",
			"pickCar": "Pour quelle voiture ?",
			"lead": "L’expo rend la direction plus fine autour du centre.",
			"expo": "Expo",
			"epaLead": "L’EPA limite la course maximale de la direction, des gaz et du frein. Avec trop peu de braquage, les virages serrés ne passent plus.",
			"epaLeft": "EPA gauche",
			"epaRight": "EPA droite",
			"epaGas": "EPA gaz",
			"epaBrake": "EPA frein",
			"epaPedals": "Moins de gaz ralentit la voiture, moins de frein allonge le freinage. Les points de freinage s’adaptent.",
			"edit": "Les gaz ouvrent une valeur, le volant la change, les gaz valident.",
			"less": "Moins",
			"more": "Plus",
			"off": "Sans expo : les roues suivent le volant de façon régulière.",
			"effect": {
				"parts": [
					"Volant à moitié tourné, on braque à ",
					" % au lieu de 50 %."
				]
			},
			"note": {
				"parts": [
					"Valable pour ",
					" et enregistré aussitôt. Si la radiocommande a déjà de l’expo, mets-la à 0, sinon elle compte deux fois."
				]
			},
			"graph": "Courbe : braquage des roues selon la position du volant",
			"wheelLeft": "Volant à gauche",
			"wheelRight": "Volant à droite",
			"tyresLeft": "Roues à gauche",
			"tyresRight": "Roues à droite"
		},
		"controls": {
			"title": "Commandes",
			"radio": "Radiocommande",
			"keyboard": "Clavier",
			"driving": "En conduite",
			"menus": "Dans les menus",
			"space": "Espace",
			"or": "ou",
			"rows": {
				"steer": [
					"Diriger",
					"tourner le volant"
				],
				"throttle": [
					"Accélérer",
					"tirer la gâchette"
				],
				"brake": [
					"Freiner, puis reculer",
					"pousser la gâchette"
				],
				"pause": [
					"Pause",
					"bouton, ou freiner 3 secondes à l’arrêt"
				],
				"marshal": [
					"Le commissaire replace la voiture",
					"bouton, si la voiture est bloquée"
				],
				"restart": [
					"Recommencer",
					"dans la pause"
				],
				"camera": [
					"Changer de vue",
					"dans la pause"
				],
				"sound": [
					"Activer ou couper le son",
					"dans le menu « Son »"
				],
				"select": [
					"Choisir",
					"tourner le volant"
				],
				"confirm": [
					"Confirmer",
					"tirer la gâchette"
				],
				"back": [
					"Retour",
					"pousser la gâchette"
				]
			}
		},
		"hud": {
			"demo": "Montre-moi",
			"camera": "Changer de vue",
			"menu": "Menu",
			"pause": "Pause",
			"resume": "Continuer",
			"pauseHint": "Bouton de la radiocommande : pause",
			"brakeIn": "Freine dans",
			"restart": "Recommencer",
			"exit": "Quitter",
			"key": {
				"parts": [
					"Touche ",
					""
				]
			},
			"brake": "Freine",
			"wheel": "Position du volant"
		},
		"parking": {
			"help": {
				"full": {
					"name": "Beaucoup d’aide",
					"hint": "Bande de couleur, repère sur le volant, sons et voix"
				},
				"some": {
					"name": "Un peu d’aide",
					"hint": "Ligne verte et son pour redresser"
				},
				"none": {
					"name": "Tout seul",
					"hint": "Seulement les cônes"
				}
			},
			"free": "Rouler sans exercice",
			"freeLot": "Parking",
			"freeLotHint": "Beaucoup de place et quelques cônes",
			"freeGo": "C’est parti",
			"demo": "Regarde le volant : braquer, tenir, revenir doucement au centre.",
			"pullToStart": "Tire la gâchette pour démarrer.",
			"steerLeft": "Tourne à gauche",
			"steerRight": "Tourne à droite",
			"unwind": "Retour au centre",
			"next": "Exercice suivant",
			"lessHelp": "Avec moins d’aide",
			"choose": "Tous les exercices",
			"traceLegend": "Ici, le volant était encore tourné.",
			"endless": "Sans fin",
			"loopStart": "Tire la gâchette. Pour arrêter : bouton de la radiocommande, ou freine 3 secondes à l’arrêt.",
			"exercises": "Exercices",
			"around": {
				"left": "vers la gauche",
				"right": "vers la droite"
			},
			"brakeMiss": {
				"parts": [
					"à ",
					" m du centre"
				]
			},
			"release": "Lâche la gâchette pour continuer.",
			"brakeHits": {
				"parts": [
					"",
					" fois sur ",
					" dans la zone"
				]
			},
			"lessons": {
				"rechts": "Virage à droite",
				"links": "Virage à gauche",
				"zickzack": "À droite, puis à gauche",
				"kehre": "Demi-tour et retour",
				"slalom": "Slalom",
				"acht": "Le grand huit",
				"oval": "Ovale",
				"rundkurs": "Petit circuit",
				"bremsen": "Freiner au bon endroit"
			}
		},
		"race": {
			"help": {
				"full": {
					"name": "Guidé",
					"hint": "Trajectoire en couleur, panneaux de freinage, compte à rebours et voix"
				},
				"some": {
					"name": "Points de freinage",
					"hint": "Panneaux de freinage et points de corde, un son pour freiner"
				},
				"none": {
					"name": "Libre",
					"hint": "Aucune aide, seulement le bilan à la fin"
				}
			},
			"tracks": {
				"club": "Circuit du club",
				"hall": "Piste sur moquette",
				"carpetOffroad": "Tout-terrain en salle",
				"clay": "Piste en terre",
				"arena": "Gymnase",
				"hangar": "Hangar"
			},
			"trackHints": {
				"club": "En extérieur, asphalte, 126 m",
				"hall": "En salle, beaucoup de grip, couloirs étroits",
				"carpetOffroad": "Moquette, rampes, dessus et dessous, 93 m",
				"clay": "Dehors, terre battue, sauts et pont, 104 m",
				"arena": "Moquette, rampes en bois et mur incurvé, 146 m",
				"hangar": "Moquette, double bosse et mur incurvé, 141 m"
			},
			"cars": {
				"trainer": {
					"name": "Voiture d’apprentissage",
					"hint": "Très calme, jusqu’à 13 km/h"
				},
				"stock": {
					"name": "Coupé Cup",
					"hint": "Classe débutants, jusqu’à 29 km/h"
				},
				"club": {
					"name": "Prototype",
					"hint": "Léger et rapide, jusqu’à 47 km/h"
				},
				"buggyClassic": {
					"name": "Buggy classique",
					"hint": "Propulsion, jusqu’à 28 km/h"
				},
				"buggy4wd": {
					"name": "Buggy 4x4",
					"hint": "Jusqu’à 47 km/h"
				},
				"monsterVan": {
					"name": "Van monstre",
					"hint": "Gros pneus, se cabre et tangue"
				}
			},
			"fiveLaps": "Faire 5 tours",
			"best": "Meilleur tour avec cette voiture",
			"ideal": "Tour idéal avec cette voiture",
			"drillTitle": "S’exercer sur un seul virage",
			"drill": {
				"parts": [
					"S’exercer : ",
					""
				]
			},
			"map": "Plan du circuit avec virages numérotés",
			"readyLap": "Tire la gâchette pour lancer le tour.",
			"readyDrill": "Tire la gâchette. La voiture roule déjà vers le virage.",
			"reset": "Voiture replacée. Ce tour ne compte pas.",
			"callMarshal": "Barre d’espace ou bouton de la radiocommande : le commissaire replace ta voiture.",
			"lap": "Tour",
			"lapDone": {
				"parts": [
					"Tour ",
					""
				]
			},
			"lapInvalid": {
				"parts": [
					"Tour ",
					", ne compte pas : hors piste"
				]
			},
			"lapOf": {
				"parts": [
					"Tour ",
					" sur ",
					""
				]
			},
			"tryOf": {
				"parts": [
					"Essai ",
					" sur ",
					""
				]
			},
			"bestLap": "Meilleur tour",
			"noCleanLap": "Pas encore de tour propre",
			"empty": "Passe au moins un virage en entier pour voir ton bilan ici.",
			"keepGoing": "Continue comme ça",
			"nextUp": {
				"parts": [
					"À travailler : ",
					""
				]
			},
			"record": "C’est ton nouveau meilleur tour.",
			"offTrackLap": {
				"parts": [
					"",
					", hors piste"
				]
			},
			"crossedOut": "Les tours barrés ne comptent pas : hors de la piste.",
			"columns": {
				"corner": "Virage",
				"attempt": "Essai",
				"result": "Résultat",
				"mostly": "Le plus souvent",
				"speed": "Vitesse",
				"loss": "Perte"
			},
			"legend": "Vitesse : point le plus lent en km/h, valeur idéale entre parenthèses. Perte : par rapport à la trajectoire idéale.",
			"driveAgain": "Rouler encore",
			"tips": {
				"clean": {
					"parts": [
						"propre"
					]
				},
				"brakeLate": {
					"parts": [
						"freiné ",
						" m trop tard"
					]
				},
				"brakeEarly": {
					"parts": [
						"freiné ",
						" m trop tôt"
					]
				},
				"noBrake": {
					"parts": [
						"pas freiné, trop vite dans le virage"
					]
				},
				"tooSlow": {
					"parts": [
						"trop lent dans le virage"
					]
				},
				"tooFast": {
					"parts": [
						"trop vite, la voiture a élargi"
					]
				},
				"missedApex": {
					"parts": [
						"point de corde manqué de ",
						" m"
					]
				},
				"offTrack": {
					"parts": [
						"hors piste"
					]
				},
				"barrier": {
					"parts": [
						"bordure touchée"
					]
				},
				"lowGas": {
					"parts": [
						"trop lent dans la ligne droite avant"
					]
				}
			},
			"advice": {
				"clean": "Ce virage est bon. Essaie de freiner un peu plus tard.",
				"brakeLate": "Freine plus tôt et relâche doucement la gâchette au moment de braquer.",
				"brakeEarly": "Laisse rouler la voiture plus longtemps, puis freine plus fort.",
				"noBrake": "Freine en ligne droite, avant de braquer.",
				"tooSlow": "Relâche le frein plus tôt et garde plus de vitesse au point de corde.",
				"tooFast": "Ralentis davantage avant de braquer, la voiture tiendra alors sa trajectoire.",
				"missedApex": "Regarde le point de corde bleu avant de braquer.",
				"offTrack": "Entre plus lentement dans le virage jusqu’à ce que la voiture reste en piste.",
				"barrier": "Entre plus lentement dans le virage et garde une main d’écart avec la bordure.",
				"lowGas": "Remets les gaz plus tôt en sortie et reste à fond jusqu’au point de freinage."
			}
		},
		"signs": {
			"order": "FREINER, BRAQUER, GAZ",
			"battery": "BATTERIE PLEINE ?",
			"calm": "MAIN CALME, TOUR RAPIDE",
			"tyres": "PNEUS CHAUDS ?",
			"glue": "FLANCS COLLÉS, TOUR GAGNÉ",
			"start": "DÉPART",
			"finish": "ARRIVÉE",
			"market": "MARCHÉ",
			"shop": [
				"FRUITS",
				"PAIN",
				"PROMO",
				"FRAIS"
			]
		},
		"spoken": {
			"left": "Gauche",
			"right": "Droite",
			"unwind": "Redresse",
			"lost": "La voiture est partie trop loin. Essaie encore une fois.",
			"gate": "Arrivée manquée de peu. Passe bien entre les deux cônes.",
			"cones": {
				"parts": [
					"",
					" cônes sont tombés. Garde un peu plus de distance."
				]
			},
			"brakeLane": {
				"inBox": "En plein dans la zone !",
				"tooShort": "Arrêt trop tôt. Freine plus tard ou plus doucement.",
				"tooLong": "Trop loin. Freine plus tôt ou plus fort.",
				"tooSlow": "Accélère plus avant de freiner.",
				"noBrake": "La voiture a juste roulé jusqu’à l’arrêt. Utilise le frein."
			},
			"intros": {
				"rechts": "La voiture roule toute seule. Tourne à droite, puis ramène doucement le volant au centre.",
				"links": "Maintenant à gauche. Braque, tiens, et reviens doucement au centre.",
				"zickzack": "Deux virages. Entre les deux, le volant reste un instant au centre.",
				"kehre": "Fais un grand virage jusqu’à ce que la voiture te regarde. Commence à redresser à temps.",
				"slalom": "Maintenant, c’est toi qui accélères. Roule lentement autour des cônes.",
				"acht": "Dessine un huit. Après chaque boucle, ramène doucement le volant au centre.",
				"oval": "Tourne autour de l’ovale aussi longtemps que tu veux. Braque, tiens, puis reviens calmement au centre.",
				"rundkurs": "Roule sur le circuit aussi longtemps que tu veux. Chaque virage est différent, alors regarde toujours déjà le suivant.",
				"bremsen": "Accélère, puis freine pour que ta voiture s’arrête dans la zone. Tu n’as pas besoin de tourner le volant."
			},
			"verdicts": {
				"clean": "Super, tu as redressé tout en douceur !",
				"ok": "Bien ! Commence à redresser encore un peu plus tôt.",
				"late": "Commence à redresser plus tôt.",
				"missed": "La voiture a continué à tourner. Ramène le volant au centre plus tôt.",
				"snapped": "Ne laisse pas le volant revenir d’un coup. Ramène-le lentement au centre.",
				"short": "Braque un peu plus dans le virage."
			},
			"corners": {
				"hairpin": "Épingle",
				"kink": "Cassure",
				"infield": "Virage intérieur",
				"top": "Virage du haut",
				"fastLeft": "Gauche rapide",
				"chicaneLeft": "Chicane à gauche",
				"chicaneRight": "Chicane à droite",
				"final": "Dernier virage",
				"sweep": "Grande courbe",
				"pits": "Épingle des stands",
				"ring": "Épingle de l’anneau",
				"drop": "La goutte",
				"blue": "Épingle bleue",
				"windows": "Virage des fenêtres",
				"wall": "Virage du mur",
				"bend": "Demi-droite",
				"island": "Épingle de l’îlot",
				"snail": "L’escargot",
				"slope": "Épingle du talus",
				"bridge": "Épingle du pont",
				"bridgeExit": "Sortie du pont",
				"fence": "Épingle de la clôture",
				"bowl": "La cuvette",
				"steepWall": "Virage du mur incliné"
			},
			"tips": {
				"clean": "Propre",
				"brakeLate": "Freiné trop tard",
				"brakeEarly": "Freiné trop tôt",
				"noBrake": "Freine ici",
				"tooSlow": "Garde plus de vitesse",
				"tooFast": "Trop vite",
				"missedApex": "Plus près de la corde",
				"offTrack": "Hors piste",
				"barrier": "Bordure touchée",
				"lowGas": "Accélère plus tôt"
			}
		}
	}
}
