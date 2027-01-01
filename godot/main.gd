## Startpunkt: öffnet die App und fragt einmal nach einer neueren Version.
extends Node

var _app := App.new()


func _ready() -> void:
	add_child(_app)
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
