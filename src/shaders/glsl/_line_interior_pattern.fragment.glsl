#ifdef LINE_FILL_PATTERN
uniform highp vec2 u_texsize;
uniform lowp float u_fade;
uniform sampler2D u_fill_image;

in highp vec4 v_fill_pattern_from;
in highp vec4 v_fill_pattern_to;
in highp vec4 v_fill_pattern_pos;
in lowp float v_fill_pattern_opacity;

vec4 interiorPattern() {
    vec4 from = texture(u_fill_image, mix(v_fill_pattern_from.xy, v_fill_pattern_from.zw, mod(v_fill_pattern_pos.xy, 1.0)) / u_texsize);
    vec4 to = texture(u_fill_image, mix(v_fill_pattern_to.xy, v_fill_pattern_to.zw, mod(v_fill_pattern_pos.zw, 1.0)) / u_texsize);
    return mix(from, to, u_fade) * v_fill_pattern_opacity;
}
#endif
