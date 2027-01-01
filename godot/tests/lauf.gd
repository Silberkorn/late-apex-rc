## Führt alle Tests ohne Fenster aus. Aufruf über tools/godot/pruefen.sh, dort steht auch, wie man einzelne auswählt.
extends SceneTree


## Ein Laufzeitfehler bricht in GDScript nur die Methode ab. Ohne das hier sähe der Test danach bestanden aus.
class Mitschrift extends Logger:
	var meldungen: PackedStringArray = []

	func _log_error(function: String, file: String, line: int, code: String, rationale: String, _editor: bool, type: int, _traces: Array[ScriptBacktrace]) -> void:
		if type != ERROR_TYPE_WARNING:
			meldungen.append("%s (%s:%d, %s)" % [rationale if rationale else code, file, line, function])


func _init() -> void:
	var mitschrift := Mitschrift.new()
	OS.add_logger(mitschrift)
	var auswahl := OS.get_cmdline_user_args()
	var bestanden := 0
	var gescheitert := 0
	# Auch was kein Test benutzt, muss sich laden lassen. Sonst fielen Fehler darin nicht auf.
	for datei: String in _dateien("res://"):
		if datei.get_file().begins_with("test_") or datei == "res://tests/lauf.gd":
			continue
		mitschrift.meldungen.clear()
		var modul: GDScript = load(datei)
		if modul == null or mitschrift.meldungen:
			gescheitert += 1
			print("FEHLER %s lässt sich nicht laden" % datei)
			for m: String in mitschrift.meldungen:
				print("       ", m)
	for datei: String in _dateien("res://tests/"):
		if not datei.get_file().begins_with("test_"):
			continue
		if auswahl and not Array(auswahl).any(func(a: String) -> bool: return datei.contains(a)):
			continue
		mitschrift.meldungen.clear()
		var skript: GDScript = load(datei)
		if skript == null or not skript.can_instantiate():
			gescheitert += 1
			print("FEHLER %s lässt sich nicht laden" % datei)
			for m: String in mitschrift.meldungen:
				print("       ", m)
			mitschrift.meldungen.clear()
			continue
		for methode: Dictionary in skript.get_script_method_list():
			var name: String = methode.name
			if not name.begins_with("test_"):
				continue
			var test: Pruefung = skript.new()
			mitschrift.meldungen.clear()
			var beginn := Time.get_ticks_msec()
			test.call(name)
			var probleme := test.fehler.duplicate()
			probleme.append_array(mitschrift.meldungen)
			if test.geprueft == 0:
				probleme.append("prüft nichts")
			var ort := "%s %s (%d ms)" % [datei.get_file(), name, Time.get_ticks_msec() - beginn]
			if probleme.is_empty():
				bestanden += 1
				print("ok     ", ort)
			else:
				gescheitert += 1
				print("FEHLER ", ort)
				for p: String in probleme.slice(0, 8):
					print("       ", p)
	print("%d bestanden, %d gescheitert" % [bestanden, gescheitert])
	quit(1 if gescheitert or bestanden == 0 else 0)


func _dateien(ordner: String) -> PackedStringArray:
	var liste: PackedStringArray = []
	for d: String in DirAccess.get_directories_at(ordner):
		liste.append_array(_dateien(ordner + d + "/"))
	for f: String in DirAccess.get_files_at(ordner):
		if f.ends_with(".gd"):
			liste.append(ordner + f)
	return liste
