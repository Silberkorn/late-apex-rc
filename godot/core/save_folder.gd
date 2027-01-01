## Legt jeden Schlüssel als eigene Datei in einem Ordner ab.
class_name SaveFolder
extends Store.Backend

var _folder: String


func _init(folder: String = "user://spielstand") -> void:
	_folder = folder
	DirAccess.make_dir_recursive_absolute(folder)


func _path(key: String) -> String:
	return _folder.path_join(key.replace("/", "-") + ".json")


func get_item(key: String) -> String:
	var path := _path(key)
	return FileAccess.get_file_as_string(path) if FileAccess.file_exists(path) else ""


## Erst vollständig daneben schreiben, dann tauschen: Ein Absturz mittendrin lässt den alten Stand stehen.
func set_item(key: String, value: String) -> void:
	var path := _path(key)
	var file := FileAccess.open(path + ".neu", FileAccess.WRITE)
	if not file or not file.store_string(value):
		push_warning("Der Spielstand lässt sich nicht speichern.")
		return
	file.close()
	DirAccess.rename_absolute(path + ".neu", path)


func remove_item(key: String) -> void:
	if FileAccess.file_exists(_path(key)):
		DirAccess.remove_absolute(_path(key))


## Übernimmt beim ersten Start den Stand der bisherigen App. Deren Dateien bleiben, wie sie sind.
## Die Fernsteuerung muss man einmal neu einrichten: Godot zählt Achsen anders, alte Werte würden falsch lenken.
func adopt(old_file: String = old_app_file()) -> bool:
	if FileAccess.file_exists(_path(Store.KEY)) or not FileAccess.file_exists(old_file):
		return false
	var json := JSON.new()
	if json.parse(FileAccess.get_file_as_string(old_file)) != OK or not json.data is Dictionary:
		push_warning("Der Stand der bisherigen App ist nicht lesbar.")
		return false
	var found: Dictionary = json.data
	var keys := found.keys()
	# Der erste Fahrer zuletzt: Erst mit seiner Datei gilt die Übernahme als fertig.
	keys.erase(Store.KEY)
	keys.append(Store.KEY)
	for key: String in keys:
		var text: Variant = found.get(key)
		if not text is String or not (key == Store.KEY or key.begins_with(Store.KEY + "/")):
			continue
		if json.parse(text) == OK and json.data is Dictionary and json.data.has("calibrations"):
			json.data.calibrations = {}
			text = JSON.stringify(json.data, "", false, true)
		set_item(key, text)
	return true


static func old_app_file() -> String:
	return OS.get_config_dir().path_join("rc-fahrtrainer/spielstand.json")
