## Schreibt die Vergleichsdaten neu. Aufruf über tools/godot/aufnehmen.sh: Zielordner, danach Namen ohne Endung.
## Ohne Namen nennt es nur, was es aufzeichnen kann.
extends SceneTree


func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var alle := Aufnahme.alle()
	if args.size() < 2:
		print("\n".join(alle.keys()))
		quit()
		return
	for name: String in args.slice(1):
		var beginn := Time.get_ticks_msec()
		var inhalt: Dictionary = alle[name].call()
		var file := FileAccess.open(args[0].path_join(name + ".json"), FileAccess.WRITE)
		file.store_line(JSON.stringify(inhalt, "", false))
		file.close()
		print("%s %d ms" % [name, Time.get_ticks_msec() - beginn])
	quit()
