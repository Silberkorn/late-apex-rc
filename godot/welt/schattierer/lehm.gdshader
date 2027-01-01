// Lehm wie boden.gdshader, mit Ton und weichem Rand aus den Eckenfarben. Die Helligkeit der Kachel gilt als Höhe.
shader_type spatial;
render_mode cull_disabled, depth_draw_never;
#include "boden.gdshaderinc"
void fragment() {
	vec2 uv = UV / groesse;
	vec3 c = varied(farbe, uv).rgb * ton;
	float fleck = noise(uv * 0.21) + noise(uv * 0.67) - 1.0;
	ALBEDO = c * (1.0 + flecken * fleck) * COLOR.rgb;
	ALPHA = COLOR.a;
	// Steigung der Kachel in Weltrichtung; festgefahrene Stellen glänzen etwas.
	vec2 e = vec2(1.0 / 512.0, 0.0);
	float h = varied(farbe, uv).g;
	vec2 g = vec2(varied(farbe, uv + e.xy).g - h, varied(farbe, uv + e.yx).g - h) * relief;
	vec3 welt = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz;
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(welt + vec3(-g.x, 0.0, g.y)), 0.0)).xyz);
	ROUGHNESS = clamp(0.86 - 0.18 * fleck, 0.55, 1.0);
	SPECULAR = 0.35;
}
