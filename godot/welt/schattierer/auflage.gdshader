// Flache, durchsichtige Auflagen ohne Licht: Gummiabrieb, Schmutz, Kontaktschatten, Waldrand
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, fog_disabled, shadows_disabled;
uniform sampler2D bild : source_color, repeat_enable, filter_linear_mipmap_anisotropic, hint_default_white;
uniform vec4 farbe : source_color = vec4(1.0);
uniform vec2 kacheln = vec2(1.0);
uniform vec2 versatz = vec2(0.0);
uniform float staerke = 1.0;
void fragment() {
	vec4 c = texture(bild, UV * kacheln + versatz) * farbe * COLOR;
	ALBEDO = c.rgb;
	ALPHA = c.a * staerke;
}
