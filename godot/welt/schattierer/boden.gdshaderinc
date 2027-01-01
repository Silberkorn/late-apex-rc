uniform sampler2D farbe : source_color, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D normale : repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D rauheit : repeat_enable, filter_linear_mipmap_anisotropic;
uniform float groesse = 2.0;
uniform vec3 ton = vec3(1.0);
uniform float relief = 1.0;
uniform float flecken = 0.3;
uniform float buntheit = 1.0;

float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec2 k = vec2(12.99, 78.23);
	vec4 h = fract(sin(vec4(dot(i, k), dot(i + vec2(1, 0), k), dot(i + vec2(0, 1), k), dot(i + 1.0, k))) * 43758.55);
	return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}

vec4 varied(sampler2D t, vec2 uv) {
	float k = smoothstep(0.4, 0.6, noise(uv * 0.43) * 0.7 + noise(uv * 1.7) * 0.3);
	vec2 other = mat2(vec2(0.7986, -0.6018), vec2(0.6018, 0.7986)) * uv * 0.87 + vec2(0.37, 0.71);
	return mix(texture(t, vec2(uv.x, -uv.y)), texture(t, vec2(other.x, -other.y)), k);
}

void boden(vec2 meter, vec4 ecke, inout vec3 albedo, inout float rau, inout vec3 normal, mat4 sicht) {
	vec2 uv = meter / groesse;
	vec3 c = varied(farbe, uv).rgb * ton;
	c = mix(vec3(dot(c, vec3(0.3333))), c, buntheit);
	albedo = c * (1.0 + flecken * (noise(uv * 0.21) + noise(uv * 0.67) - 1.0));
	rau = varied(rauheit, uv).g;
	vec3 n = varied(normale, uv).xyz * 2.0 - 1.0;
	n.xy *= relief;
	normal = normalize((sicht * vec4(n.x, n.z, -n.y, 0.0)).xyz);
}
