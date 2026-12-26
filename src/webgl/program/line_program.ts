import {Uniform1i, Uniform1f, Uniform2f, Uniform3f} from '../uniform_binding.ts';
import {pixelsToTileUnits} from '../../source/pixels_to_tile_units.ts';
import {translatePosition} from '../../util/util.ts';

import type {Context} from '../../webgl/context.ts';
import type {UniformValues, UniformLocations} from '../uniform_binding.ts';
import type {Tile} from '../../tile/tile.ts';
import type {PatternUniformsType} from './pattern.ts';
import type {LineStyleLayer} from '../../style/style_layer/line_style_layer.ts';
import type {LineAtlas} from '../../render/line_atlas.ts';
import type {CrossfadeParameters} from '../../style/evaluation_parameters.ts';
import type {ProjectedCamera} from '../../camera/projected_camera.ts';
import type {PreparedShader} from '../../shaders/shaders.ts';

/** Makes a line program draw `line-fill-pattern`. */
export const LINE_FILL_PATTERN = '#define LINE_FILL_PATTERN';

/** Makes a line program measure dashes along the line, without the attribute that corrects them for its offset. */
const LINE_DASHES_IGNORE_OFFSET = '#define LINE_DASHES_IGNORE_OFFSET';

type LineFillPatternUniformsType = Omit<PatternUniformsType, 'u_image'> & {
    'u_fill_image': Uniform1i;
};

/** The first uniforms belong to programs that draw `line-fill-pattern`: the others leave them out. */
export type LineUniformsType = Partial<LineFillPatternUniformsType> & {
    'u_translation': Uniform2f;
    'u_ratio': Uniform1f;
};

export type LineGradientUniformsType = Partial<LineFillPatternUniformsType> & {
    'u_translation': Uniform2f;
    'u_ratio': Uniform1f;
    'u_image': Uniform1i;
    'u_image_height': Uniform1f;
};

export type LinePatternUniformsType = {
    'u_translation': Uniform2f;
    'u_texsize': Uniform2f;
    'u_ratio': Uniform1f;
    'u_image': Uniform1i;
    'u_scale': Uniform3f;
    'u_fade': Uniform1f;
};

export type LineSDFUniformsType = Partial<LineFillPatternUniformsType> & {
    'u_translation': Uniform2f;
    'u_ratio': Uniform1f;
    'u_tileratio': Uniform1f;
    'u_crossfade_from': Uniform1f;
    'u_crossfade_to': Uniform1f;
    'u_image': Uniform1i;
    'u_mix': Uniform1f;
    'u_lineatlas_width': Uniform1f;
    'u_lineatlas_height': Uniform1f;
};

export type LineGradientSDFUniformsType = Partial<LineFillPatternUniformsType> & {
    'u_translation': Uniform2f;
    'u_ratio': Uniform1f;
    'u_image': Uniform1i;
    'u_image_height': Uniform1f;
    'u_tileratio': Uniform1f;
    'u_crossfade_from': Uniform1f;
    'u_crossfade_to': Uniform1f;
    'u_image_dash': Uniform1i;
    'u_mix': Uniform1f;
    'u_lineatlas_width': Uniform1f;
    'u_lineatlas_height': Uniform1f;
};

/** Vertex attributes every GPU is sure to have. */
const GUARANTEED_ATTRIBUTES = 16;

/**
 * Keeps a program that also draws the interior of polygons within {@link GUARANTEED_ATTRIBUTES}, past which it would not link.
 *
 * Only dashes along an offset, a pattern and nearly every other property set by expressions reach that limit together.
 * Dashes are then measured along the line rather than along its offset, and a pattern that still does not fit is left out.
 *
 * @param binderAttributes - the attributes of the properties set by expressions
 * @returns the defines to compile the program with
 */
export function fitLineAttributes(source: PreparedShader, binderAttributes: string[], defines: string[]): string[] {
    const used = binderAttributes.filter(name => source.vertexSource.includes(` ${name};`));
    const withoutPattern = defines.filter(define => define !== LINE_FILL_PATTERN);
    const options = [defines, withoutPattern].flatMap(option => [option, [...option, LINE_DASHES_IGNORE_OFFSET]]);
    return options.find(option => {
        const count = used.filter(name => option.includes(LINE_FILL_PATTERN) || !name.startsWith('a_fill_pattern')).length;
        const dropped = option.includes(LINE_DASHES_IGNORE_OFFSET) ? 1 : 0;
        return (source.staticAttributes?.length ?? 0) + count - dropped <= GUARANTEED_ATTRIBUTES;
    }) ?? defines;
}

const lineFillPatternUniforms = (context: Context, locations: UniformLocations): Partial<LineFillPatternUniformsType> => locations.u_fill_image ? {
    'u_fill_image': new Uniform1i(context, locations.u_fill_image),
    'u_texsize': new Uniform2f(context, locations.u_texsize),
    'u_scale': new Uniform3f(context, locations.u_scale),
    'u_fade': new Uniform1f(context, locations.u_fade),
    'u_pixel_coord_upper': new Uniform2f(context, locations.u_pixel_coord_upper),
    'u_pixel_coord_lower': new Uniform2f(context, locations.u_pixel_coord_lower)
} : {};

const lineUniforms = (context: Context, locations: UniformLocations): LineUniformsType => ({
    ...lineFillPatternUniforms(context, locations),
    'u_translation': new Uniform2f(context, locations.u_translation),
    'u_ratio': new Uniform1f(context, locations.u_ratio),
});

const lineGradientUniforms = (context: Context, locations: UniformLocations): LineGradientUniformsType => ({
    ...lineFillPatternUniforms(context, locations),
    'u_translation': new Uniform2f(context, locations.u_translation),
    'u_ratio': new Uniform1f(context, locations.u_ratio),
    'u_image': new Uniform1i(context, locations.u_image),
    'u_image_height': new Uniform1f(context, locations.u_image_height)
});

const linePatternUniforms = (context: Context, locations: UniformLocations): LinePatternUniformsType => ({
    'u_translation': new Uniform2f(context, locations.u_translation),
    'u_texsize': new Uniform2f(context, locations.u_texsize),
    'u_ratio': new Uniform1f(context, locations.u_ratio),
    'u_image': new Uniform1i(context, locations.u_image),
    'u_scale': new Uniform3f(context, locations.u_scale),
    'u_fade': new Uniform1f(context, locations.u_fade)
});

const lineSDFUniforms = (context: Context, locations: UniformLocations): LineSDFUniformsType => ({
    ...lineFillPatternUniforms(context, locations),
    'u_translation': new Uniform2f(context, locations.u_translation),
    'u_ratio': new Uniform1f(context, locations.u_ratio),
    'u_image': new Uniform1i(context, locations.u_image),
    'u_mix': new Uniform1f(context, locations.u_mix),
    'u_tileratio': new Uniform1f(context, locations.u_tileratio),
    'u_crossfade_from': new Uniform1f(context, locations.u_crossfade_from),
    'u_crossfade_to': new Uniform1f(context, locations.u_crossfade_to),
    'u_lineatlas_width': new Uniform1f(context, locations.u_lineatlas_width),
    'u_lineatlas_height': new Uniform1f(context, locations.u_lineatlas_height)
});

const lineGradientSDFUniforms = (context: Context, locations: UniformLocations): LineGradientSDFUniformsType => ({
    ...lineFillPatternUniforms(context, locations),
    'u_translation': new Uniform2f(context, locations.u_translation),
    'u_ratio': new Uniform1f(context, locations.u_ratio),
    'u_image': new Uniform1i(context, locations.u_image),
    'u_image_height': new Uniform1f(context, locations.u_image_height),
    'u_tileratio': new Uniform1f(context, locations.u_tileratio),
    'u_crossfade_from': new Uniform1f(context, locations.u_crossfade_from),
    'u_crossfade_to': new Uniform1f(context, locations.u_crossfade_to),
    'u_image_dash': new Uniform1i(context, locations.u_image_dash),
    'u_mix': new Uniform1f(context, locations.u_mix),
    'u_lineatlas_width': new Uniform1f(context, locations.u_lineatlas_width),
    'u_lineatlas_height': new Uniform1f(context, locations.u_lineatlas_height)
});

const lineUniformValues = (
    projectedCamera: ProjectedCamera,
    tile: Tile,
    layer: LineStyleLayer,
    ratioScale: number,
): UniformValues<LineUniformsType> => {
    return {
        'u_translation': calculateTranslation(projectedCamera, tile, layer),
        'u_ratio': ratioScale / pixelsToTileUnits(tile, 1, projectedCamera.zoom),
    };
};

const lineGradientUniformValues = (
    projectedCamera: ProjectedCamera,
    tile: Tile,
    layer: LineStyleLayer,
    ratioScale: number,
    imageHeight: number,
): UniformValues<LineGradientUniformsType> => {
    return {...lineUniformValues(projectedCamera, tile, layer, ratioScale), 'u_image': 0,
        'u_image_height': imageHeight};
};

const linePatternUniformValues = (
    projectedCamera: ProjectedCamera,
    patternZoom: number,
    tile: Tile,
    layer: LineStyleLayer,
    ratioScale: number,
    crossfade: CrossfadeParameters,
): UniformValues<LinePatternUniformsType> => {
    const tileZoomRatio = calculateTileRatio(tile, patternZoom);
    return {
        'u_translation': calculateTranslation(projectedCamera, tile, layer),
        'u_texsize': tile.imageAtlasTexture.size,
        // camera zoom ratio
        'u_ratio': ratioScale / pixelsToTileUnits(tile, 1, projectedCamera.zoom),
        'u_image': 0,
        'u_scale': [tileZoomRatio, crossfade.fromScale, crossfade.toScale],
        'u_fade': crossfade.t,
    };
};

const lineSDFUniformValues = (
    projectedCamera: ProjectedCamera,
    patternZoom: number,
    lineAtlas: LineAtlas,
    tile: Tile,
    layer: LineStyleLayer,
    ratioScale: number,
    crossfade: CrossfadeParameters,
): UniformValues<LineSDFUniformsType> => {
    const tileRatio = calculateTileRatio(tile, patternZoom);

    return {...lineUniformValues(projectedCamera, tile, layer, ratioScale), 'u_tileratio': tileRatio,
        'u_crossfade_from': crossfade.fromScale,
        'u_crossfade_to': crossfade.toScale,
        'u_image': 0,
        'u_mix': crossfade.t,
        'u_lineatlas_width': lineAtlas.width,
        'u_lineatlas_height': lineAtlas.height};
};

const lineGradientSDFUniformValues = (
    projectedCamera: ProjectedCamera,
    patternZoom: number,
    lineAtlas: LineAtlas,
    tile: Tile,
    layer: LineStyleLayer,
    ratioScale: number,
    crossfade: CrossfadeParameters,
    imageHeight: number,
): UniformValues<LineGradientSDFUniformsType> => {
    const tileRatio = calculateTileRatio(tile, patternZoom);

    return {...lineUniformValues(projectedCamera, tile, layer, ratioScale), 'u_image': 0,
        'u_image_height': imageHeight,
        'u_tileratio': tileRatio,
        'u_crossfade_from': crossfade.fromScale,
        'u_crossfade_to': crossfade.toScale,
        'u_image_dash': 1,
        'u_mix': crossfade.t,
        'u_lineatlas_width': lineAtlas.width,
        'u_lineatlas_height': lineAtlas.height};
};

function calculateTileRatio(tile: Tile, patternZoom: number) {
    return 1 / pixelsToTileUnits(tile, 1, patternZoom);
}

function calculateTranslation(projectedCamera: ProjectedCamera, tile: Tile, layer: LineStyleLayer): [number, number] {
    // Translate line points prior to any transformation
    return translatePosition(
        projectedCamera,
        tile,
        layer.paint.get('line-translate'),
        layer.paint.get('line-translate-anchor')
    );
}

export {
    lineUniforms,
    lineGradientUniforms,
    linePatternUniforms,
    lineSDFUniforms,
    lineGradientSDFUniforms,
    lineUniformValues,
    lineGradientUniformValues,
    linePatternUniformValues,
    lineSDFUniformValues,
    lineGradientSDFUniformValues
};
