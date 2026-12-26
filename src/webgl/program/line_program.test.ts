import {describe, test, expect} from 'vitest';
import {linePatternUniformValues, lineSDFUniformValues, lineGradientSDFUniformValues} from './line_program.ts';
import {OverscaledTileID} from '../../tile/tile_id.ts';
import {createTestCamera} from '../../util/test/util.ts';

import type {Tile} from '../../tile/tile.ts';
import type {LineAtlas} from '../../render/line_atlas.ts';
import type {LineStyleLayer} from '../../style/style_layer/line_style_layer.ts';

const crossfade = {fromScale: 2, toScale: 1, t: 1};
const tile = {tileID: new OverscaledTileID(12, 0, 12, 0, 0), tileSize: 512, imageAtlasTexture: {size: [64, 64]}} as any as Tile;
const layer = {paint: {get: (name: string) => name === 'line-translate' ? [0, 0] : 'map'}} as any as LineStyleLayer;
const lineAtlas = {width: 256, height: 512} as any as LineAtlas;

describe('line pattern and dash ratio', () => {
    test('follows the pattern zoom, not the camera zoom', () => {
        const {projectedCamera} = createTestCamera({width: 512, height: 512, zoom: 12.4});
        const ratio = 16 / Math.SQRT2;

        expect(linePatternUniformValues(projectedCamera, 12.5, tile, layer, 1, crossfade).u_scale[0]).toBeCloseTo(ratio, 10);
        expect(lineSDFUniformValues(projectedCamera, 12.5, lineAtlas, tile, layer, 1, crossfade).u_tileratio).toBeCloseTo(ratio, 10);
        expect(lineGradientSDFUniformValues(projectedCamera, 12.5, lineAtlas, tile, layer, 1, crossfade, 1).u_tileratio).toBeCloseTo(ratio, 10);
    });
});
