// Fahne im Wind: am Mast fest, zum freien Ende hin immer weiter ausgelenkt
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D bild : source_color, filter_linear_mipmap_anisotropic, hint_default_white;
uniform vec4 farbe : source_color = vec4(1.0);
void vertex() {
	float weit = UV.x;
	VERTEX += NORMAL * weit * 0.05 * sin(TIME * 5.0 - weit * 7.0 + MODEL_MATRIX[3].x);
}
void fragment() {
	ALBEDO = texture(bild, UV).rgb * farbe.rgb;
	ROUGHNESS = 0.85;
	BACKLIGHT = ALBEDO * 0.3;
}
