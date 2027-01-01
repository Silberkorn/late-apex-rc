// Fotoboden ohne sichtbare Wiederholung, wie surface() in src/render/ground.ts. UV = Meter in der Ebene.
shader_type spatial;
render_mode cull_disabled;
#include "boden.gdshaderinc"
void fragment() {
	boden(UV, COLOR, ALBEDO, ROUGHNESS, NORMAL, VIEW_MATRIX);
}
