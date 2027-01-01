// Raum mit Leuchtröhren für Spiegelungen und Umgebungslicht, wie src/render/neonRoom.ts
shader_type sky;
uniform vec3 hintergrund : source_color = vec3(0.875, 0.902, 0.918);
void sky() {
	if (!AT_CUBEMAP_PASS) {
		COLOR = hintergrund;
	} else {
		vec3 d = normalize(EYEDIR);
		vec3 t = vec3(10.0, 1.55, 10.0) / max(abs(d), vec3(1e-4));
		float weg = min(t.x, min(t.y, t.z));
		vec3 p = d * weg;
		vec3 c = vec3(0.565, 0.558, 0.53);
		if (weg == t.y && d.y < 0.0) c = vec3(0.012);
		if (weg == t.y && d.y > 0.0) {
			c = vec3(0.43, 0.42, 0.40);
			// Röhren breiter und schwächer als im Raum: gleich viel Licht, aber ohne Flimmern in den Spiegelungen
			vec2 m = abs(vec2(mod(p.x + 1.875, 3.75) - 1.875, mod(p.z + 1.5, 3.0) - 1.5));
			if (m.x < 0.75 && m.y < 0.15) c = vec3(0.92, 0.96, 1.0) * 6.4;
		}
		COLOR = c * 1.25;
	}
}
