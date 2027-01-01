// Blätter und Halme im Wind, wie plantMaterial() in src/render/nature.ts; dazu scheint Licht durch.
shader_type spatial;
render_mode cull_disabled, alpha_to_coverage;
uniform sampler2D blatt : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform bool karte = true;
uniform vec3 ton = vec3(1.0);
uniform float ausschlag = 0.006;
uniform float hoehe = 0.9;
uniform float durchschein = 0.25;

void vertex() {
	vec2 place = MODEL_MATRIX[3].xz;
	float reach = pow(clamp(VERTEX.y / hoehe, 0.0, 1.2), 2.0) * ausschlag;
	VERTEX.x += reach * (sin(TIME * 1.7 + place.x * 0.6 + place.y * 0.35) + 0.4 * sin(TIME * 4.3 + place.x * 3.0 + VERTEX.z * 5.0));
	VERTEX.z += reach * 0.6 * cos(TIME * 1.3 + place.y * 0.7 + VERTEX.x * 4.0);
}
void fragment() {
	vec4 t = karte ? texture(blatt, UV) : vec4(1.0);
	ALBEDO = t.rgb * COLOR.rgb * ton;
	if (karte) { ALPHA = t.a; ALPHA_SCISSOR_THRESHOLD = 0.42; ALPHA_ANTIALIASING_EDGE = 0.3; ALPHA_TEXTURE_COORDINATE = UV * vec2(textureSize(blatt, 0)); }
	ROUGHNESS = 0.8;
	SPECULAR = 0.3;
	BACKLIGHT = ALBEDO * durchschein;
	if (!FRONT_FACING) NORMAL = -NORMAL;
}
