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
