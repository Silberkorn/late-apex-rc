// Hilfslinien am Boden: überall gleich hell, nur Schatten fallen darauf. Sonst schwebt das Auto über der Ideallinie.
shader_type spatial;
render_mode cull_disabled, depth_draw_never, fog_disabled, ambient_light_disabled, specular_disabled;
uniform vec4 farbe : source_color = vec4(1.0);
// So hell bleibt die Linie im Schatten.
const float IM_SCHATTEN = 0.5;
vec3 linear(vec3 c) {
	return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, lessThan(c, vec3(0.04045)));
}
void fragment() {
	ALBEDO = farbe.rgb * linear(COLOR.rgb);
	EMISSION = ALBEDO * IM_SCHATTEN;
	ALPHA = farbe.a;
}
void light() {
	DIFFUSE_LIGHT += vec3((1.0 - IM_SCHATTEN) * ATTENUATION);
}
