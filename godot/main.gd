## Startpunkt: öffnet die App und fragt beim Start und auf Knopfdruck nach einer neueren Version.
extends Node

var _app := App.new()
var _request := HTTPRequest.new()


func _ready() -> void:
	add_child(_app)
	_size_window()
	_request.timeout = UpdateCheck.TIMEOUT
	add_child(_request)
	_request.request_completed.connect(_on_answer)
	_app.update_wanted.connect(_search)
	_search()


func _search() -> void:
	# Die stille Suche vom Start kann noch laufen.
	_request.cancel_request()
	if _request.request(UpdateCheck.RELEASES) != OK:
		_show({"state": "failed"})


func _on_answer(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	var json := JSON.new()
	var ok := result == HTTPRequest.RESULT_SUCCESS and code == 200 and json.parse(body.get_string_from_utf8()) == OK
	_show(UpdateCheck.result(json.data if ok else null, App.version_name()))


## Ungefragt meldet sich nur eine neue Version, alles andere bleibt still.
func _show(found: Dictionary) -> void:
	if found.state == "found" or _app.update.state == "searching":
		_app.show_update(found)


## So groß wie das Fenster der bisherigen App. Godot zählt Bildpunkte, deshalb mal Skalierung.
func _size_window() -> void:
	var w := get_window()
	# Eine Größe aus der Befehlszeile gilt.
	if OS.get_cmdline_args().has("--resolution") or w.mode != Window.MODE_WINDOWED:
		return
	var free := DisplayServer.screen_get_usable_rect(w.current_screen)
	w.size = Vector2i(Vector2(1440, 900) * Look.screen_scale()).min(free.size).max(w.min_size)
	w.position = free.position + Vector2i(Vector2(free.size - w.size) * 0.5)
