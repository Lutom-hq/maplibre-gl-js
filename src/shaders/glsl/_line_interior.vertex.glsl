// 1 inside a polygon, 0 at the far side of the edge of its interior, -8 for outlines and lines.
out highp float v_interior;

#pragma maplibre: define highp vec4 fill_color
#pragma maplibre: define lowp float fill_opacity

#ifdef LINE_INTERIOR_ONLY
const bool OUTLINE_HIDDEN = true;
#else
const bool OUTLINE_HIDDEN = false;
#endif

// The two low bits of a_data.z tell the interior (1) and its edge (2) from outlines and lines (0).
float interiorCoverage(uint data_z) {
    uint kind = data_z & 3u;
    return kind == 0u ? -8.0 : 2.0 - float(kind);
}

// pos is the whole tile position, not the shifted one of outline vertices: pole vertices need all 16 bits.
// The edge of the interior reaches one device pixel out on the screen, whatever the pitch.
vec4 projectInterior(vec2 pos, vec2 extrude, vec2 translation, float ratio) {
    #pragma maplibre: initialize highp vec4 fill_color
    #pragma maplibre: initialize lowp float fill_opacity

    float highest_opacity = fill_opacity;
    #ifdef LINE_FILL_PATTERN
    v_fill_pattern_opacity = projectInteriorPattern(pos);
    highest_opacity = max(highest_opacity, v_fill_pattern_opacity);
    #endif
    #ifdef LINE_OUTLINE_ONLY
    highest_opacity = 0.0;
    #endif
    // Move vertex outside clip space to discard triangle when opacity is negligible
    if (highest_opacity < 0.01) return vec4(-2.0, -2.0, -2.0, 1.0);
    vec4 inner = projectTile(pos + translation, pos);
    if (extrude == vec2(0.0)) return inner;

    vec4 outer = projectTile(pos + extrude / ratio * projectLineThickness(pos.y) + translation, pos);
    vec2 across = outer.xy / outer.w - inner.xy / inner.w;
    float pixels = length(across * u_units_to_pixels) * u_device_pixel_ratio;
    inner.xy += across * (length(extrude) / max(pixels, 1e-6)) * inner.w;
    return inner;
}
