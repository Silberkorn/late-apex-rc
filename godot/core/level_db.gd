## Liest die Datenbank, in der die bisherige App (Electron) ihren Speicher ablegt: LevelDB, Aufbau siehe
## github.com/google/leveldb/tree/main/doc (log_format, table_format) und github.com/google/snappy/blob/main/format_description.txt.
## Nur lesend und nur so viel, wie für die Übernahme der Spielstände nötig ist.
class_name LevelDb
extends RefCounted

const BLOCK := 32768
const MAGIC := "57fb808b247547db"
## Größer wird kein Speicher der App; schützt vor Unsinn in beschädigten Dateien.
const MAX_SIZE := 64 * 1024 * 1024

## Schlüssel (hex) -> [laufende Nummer, Wert]; `null` als Wert heißt gelöscht
var _newest: Dictionary[String, Array] = {}


## Lesezeiger, der am Ende stehen bleibt, statt abzustürzen
class Cursor extends RefCounted:
	var data: PackedByteArray
	var at := 0
	var ok := true

	func _init(bytes: PackedByteArray) -> void:
		data = bytes

	func left() -> int:
		return data.size() - at

	func varint() -> int:
		var out := 0
		for shift: int in range(0, 64, 7):
			if at >= data.size():
				break
			var b := data[at]
			at += 1
			out |= (b & 0x7f) << shift
			if b < 0x80:
				return out
		ok = false
		return 0

	func take(n: int) -> PackedByteArray:
		if n < 0 or n > left():
			ok = false
			return PackedByteArray()
		at += n
		return data.slice(at - n, at)


## Speicher einer Seite als Schlüssel -> Text. `origin` bei Electron-Apps aus Dateien: `file://`
static func local_storage(folder: String, origin: String = "file://") -> Dictionary[String, String]:
	var db := LevelDb.new()
	for name: String in DirAccess.get_files_at(folder) if DirAccess.dir_exists_absolute(folder) else PackedStringArray():
		if name.get_extension() not in ["log", "ldb", "sst"]:
			continue
		var bytes := FileAccess.get_file_as_bytes(folder.path_join(name))
		# Lieber gar nichts als ein alter oder halber Stand: Der nächste Start versucht es noch einmal.
		if bytes.is_empty() and FileAccess.get_open_error() != OK:
			push_warning("Der alte Spielstand lässt sich gerade nicht lesen.")
			return {}
		if bytes.size() > MAX_SIZE:
			continue
		if name.get_extension() == "log":
			db._read_log(bytes)
		else:
			db._read_table(bytes)
	var start := ("_" + origin).to_utf8_buffer()
	start.append(0)
	var out: Dictionary[String, String] = {}
	for hex: String in db._newest:
		var key := hex.hex_decode()
		var value: Variant = db._newest[hex][1]
		if value is PackedByteArray and key.size() > start.size() and key.slice(0, start.size()) == start:
			out[_text(key.slice(start.size()))] = _text(value)
	return out


## Erstes Byte 0: UTF-16, 1: Latin-1
static func _text(bytes: PackedByteArray) -> String:
	if bytes.is_empty():
		return ""
	var rest := bytes.slice(1)
	if bytes[0] == 0:
		return rest.get_string_from_utf16()
	var wide := PackedByteArray()
	wide.resize(rest.size() * 2)
	for i: int in rest.size():
		wide[i * 2] = rest[i]
	return wide.get_string_from_utf16()


func _keep(key: PackedByteArray, number: int, value: Variant) -> void:
	var hex := key.hex_encode()
	if not _newest.has(hex) or _newest[hex][0] <= number:
		_newest[hex] = [number, value]


func _read_log(bytes: PackedByteArray) -> void:
	var record := PackedByteArray()
	var at := 0
	while at + 7 <= bytes.size():
		var room := BLOCK - at % BLOCK
		if room < 7:
			at += room
			continue
		var length := bytes.decode_u16(at + 4)
		var kind := bytes[at + 6]
		at += 7
		# Kind 0 ist vorab reservierter, noch leerer Platz.
		if kind < 1 or kind > 4 or at + length > bytes.size():
			return
		if kind == 1 or kind == 2:
			record = PackedByteArray()
		record.append_array(bytes.slice(at, at + length))
		at += length
		if kind == 1 or kind == 4:
			_read_batch(record)


func _read_batch(record: PackedByteArray) -> void:
	if record.size() < 12:
		return
	var number := record.decode_s64(0)
	var c := Cursor.new(record)
	c.at = 12
	while c.left() > 0 and c.ok:
		var put := c.take(1)[0] == 1
		var key := c.take(c.varint())
		var value: Variant = null
		if put:
			value = c.take(c.varint())
		if c.ok:
			_keep(key, number, value)
		number += 1


func _read_table(bytes: PackedByteArray) -> void:
	if bytes.size() < 48 or bytes.slice(-8).hex_encode() != MAGIC:
		return
	var foot := Cursor.new(bytes.slice(-48))
	foot.varint()
	foot.varint()
	for entry: Array in _entries(_block(bytes, foot)):
		for pair: Array in _entries(_block(bytes, Cursor.new(entry[1]))):
			var key: PackedByteArray = pair[0]
			if key.size() >= 8:
				var mark := key.decode_s64(key.size() - 8)
				_keep(key.slice(0, -8), mark >> 8, pair[1] if mark & 0xff == 1 else null)


## Block, auf den der Zeiger mit Anfang und Länge zeigt
func _block(bytes: PackedByteArray, handle: Cursor) -> PackedByteArray:
	var from := handle.varint()
	var length := handle.varint()
	if not handle.ok or from < 0 or length < 0 or from >= bytes.size() or length >= bytes.size() - from:
		return PackedByteArray()
	var raw := bytes.slice(from, from + length)
	match bytes[from + length]:
		0:
			return raw
		1:
			return unsnap(raw)
	return PackedByteArray()


## [Schlüssel, Wert] je Eintrag; gleiche Anfänge von Schlüsseln stehen nur einmal da.
func _entries(block: PackedByteArray) -> Array[Array]:
	var out: Array[Array] = []
	if block.size() < 4:
		return out
	var end := block.size() - 4 - 4 * block.decode_u32(block.size() - 4)
	if end < 0:
		return out
	var c := Cursor.new(block.slice(0, end))
	var key := PackedByteArray()
	while c.left() > 0:
		var shared := c.varint()
		var own := c.varint()
		var length := c.varint()
		if not c.ok or shared > key.size():
			break
		key = key.slice(0, shared)
		key.append_array(c.take(own))
		var value := c.take(length)
		if not c.ok:
			break
		out.append([key.duplicate(), value])
	return out


## Entpackt Snappy; leer bei beschädigten Daten
static func unsnap(packed: PackedByteArray) -> PackedByteArray:
	var c := Cursor.new(packed)
	var size := c.varint()
	var out := PackedByteArray()
	if size > MAX_SIZE:
		return out
	while c.left() > 0 and c.ok:
		var tag := c.take(1)[0]
		var length := (tag >> 2) + 1
		if tag & 3 == 0:
			if length > 60:
				length = _little(c.take(length - 60)) + 1
			out.append_array(c.take(length))
			continue
		var back := 0
		match tag & 3:
			1:
				length = ((tag >> 2) & 7) + 4
				back = ((tag >> 5) << 8) | _little(c.take(1))
			2:
				back = _little(c.take(2))
			3:
				back = _little(c.take(4))
		if back < 1 or back > out.size() or out.size() + length > size:
			return PackedByteArray()
		# Byte für Byte, weil sich Quelle und Ziel überlappen dürfen
		for i: int in length:
			out.append(out[out.size() - back])
	return out if c.ok and out.size() == size else PackedByteArray()


static func _little(bytes: PackedByteArray) -> int:
	var out := 0
	for i: int in bytes.size():
		out |= bytes[i] << (8 * i)
	return out
