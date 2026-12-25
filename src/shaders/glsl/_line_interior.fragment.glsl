in highp float v_interior;

#pragma maplibre: define highp vec4 fill_color
#pragma maplibre: define lowp float fill_opacity

// The color of the polygon interior where the fragment belongs to it, else the given color of the outline or line.
vec4 paintInterior(vec4 outline) {
    #pragma maplibre: initialize highp vec4 fill_color
    #pragma maplibre: initialize lowp float fill_opacity

    // v_interior is constant inside the polygon and falls from 1 to 0 across its edge.
    float slope = length(vec2(dFdx(v_interior), dFdy(v_interior)));
    if (v_interior < -4.0) return outline;

    // A pixel whose center lies outside is covered by what is left of its half, down to nothing half a pixel away.
    float coverage = slope < 0.01 ? 1.0 : clamp(0.5 - (1.0 - v_interior) / slope, 0.0, 1.0);
    vec4 interior = fill_color * fill_opacity;
    #ifdef LINE_FILL_PATTERN
    vec4 pattern = interiorPattern();
    interior = pattern + interior * (1.0 - pattern.a);
    #endif
    return interior * coverage;
}
