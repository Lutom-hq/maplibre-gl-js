#ifdef LINE_FILL_PATTERN
uniform vec2 u_pixel_coord_upper;
uniform vec2 u_pixel_coord_lower;
uniform vec3 u_scale;

// Top left and bottom right pixels of both images of the crossfade, and how many repeats of each lead to the vertex.
out highp vec4 v_fill_pattern_from;
out highp vec4 v_fill_pattern_to;
out highp vec4 v_fill_pattern_pos;
out lowp float v_fill_pattern_opacity;

#pragma maplibre: define highp uvec4 fill_pattern
#pragma maplibre: define lowp float fill_pattern_opacity

// Unpacks what packPatternPositions packed. Returns the opacity of the pattern, 0 where the polygon has none.
float projectInteriorPattern(vec2 pos) {
    #pragma maplibre: initialize highp uvec4 fill_pattern
    #pragma maplibre: initialize lowp float fill_pattern_opacity

    if (fill_pattern == uvec4(0u)) return 0.0;

    v_fill_pattern_from = vec4(fill_pattern & 0x3FFFu);
    v_fill_pattern_to = vec4((fill_pattern >> 14u) & 0x3FFFu);
    vec4 sixteenths = vec4(fill_pattern >> 28u);
    vec2 size_from = (v_fill_pattern_from.zw - v_fill_pattern_from.xy) / (sixteenths.x + sixteenths.y / 16.0);
    vec2 size_to = (v_fill_pattern_to.zw - v_fill_pattern_to.xy) / (sixteenths.z + sixteenths.w / 16.0);
    v_fill_pattern_pos = vec4(
        get_pattern_pos(u_pixel_coord_upper, u_pixel_coord_lower, u_scale.y * size_from, u_scale.x, pos),
        get_pattern_pos(u_pixel_coord_upper, u_pixel_coord_lower, u_scale.z * size_to, u_scale.x, pos));
    return fill_pattern_opacity;
}
#endif
