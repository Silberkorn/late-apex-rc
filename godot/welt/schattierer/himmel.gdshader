// Sichtbar ist das Foto, beleuchtet wird mit dem HDR-Bild.
shader_type sky;
uniform sampler2D foto : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D licht : filter_linear, repeat_enable, hint_default_black;
uniform float drehung = -123.9;
void sky() {
	float u = (atan(EYEDIR.z, EYEDIR.x) + radians(drehung)) / TAU + 0.5;
	float v = 0.5 - asin(clamp(EYEDIR.y, -1.0, 1.0)) / PI;
	COLOR = AT_CUBEMAP_PASS ? textureLod(licht, vec2(u, v), 0.0).rgb * 0.9 : textureLod(foto, vec2(u, v), 0.0).rgb;
}
