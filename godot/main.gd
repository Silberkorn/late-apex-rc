## Startpunkt: öffnet die App und fragt einmal nach einer neueren Version.
extends Node

var _app := App.new()


func _ready() -> void:
	add_child(_app)
	_size_window()
	var request := HTTPRequest.new()
	request.timeout = UpdateCheck.TIMEOUT
	add_child(request)
	request.request_completed.connect(func(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
		# Ohne Netz bleibt alles still, die App geht auch so.
		if result == HTTPRequest.RESULT_SUCCESS and code == 200:
			var version := UpdateCheck.newer_version(JSON.parse_string(body.get_string_from_utf8()), App.version_name())
			if version:
				_app.announce_version(version))
	request.request(UpdateCheck.RELEASES)


## So groß wie das Fenster der bisherigen App. Godot zählt Bildpunkte, deshalb mal Skalierung.
func _size_window() -> void:
	var w := get_window()
	# Eine Größe aus der Befehlszeile gilt.
	if OS.get_cmdline_args().has("--resolution") or w.mode != Window.MODE_WINDOWED:
		return
	var free := DisplayServer.screen_get_usable_rect(w.current_screen)
	w.size = Vector2i(Vector2(1440, 900) * Look.screen_scale()).min(free.size).max(w.min_size)
	w.position = free.position + Vector2i(Vector2(free.size - w.size) * 0.5)
