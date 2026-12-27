import {describe, test, expect} from 'vitest';
import {patternUniformValues} from './pattern.ts';
import {OverscaledTileID} from '../../tile/tile_id.ts';

import type {Tile} from '../../tile/tile.ts';

const crossfade = {fromScale: 2, toScale: 1, t: 1};

function createTile(z: number, x: number, y: number, wrap: number = 0): Tile {
    return {tileID: new OverscaledTileID(z, wrap, z, x, y), tileSize: 512, imageAtlasTexture: {size: [64, 64]}} as any as Tile;
}

/** The pixel coordinate the shader rebuilds from the two halves, before it takes it modulo the pattern size. */
function pixelCoord(patternZoom: number, tile: Tile): number[] {
    const values = patternUniformValues(crossfade, patternZoom, tile);
    return [0, 1].map(axis => values.u_pixel_coord_upper[axis] * 65536 + values.u_pixel_coord_lower[axis]);
}

describe('patternUniformValues', () => {
    test('sizes the pattern on the pattern zoom', () => {
        expect(patternUniformValues(crossfade, 12, createTile(12, 0, 0)).u_scale[0]).toBe(1 / 16);
        expect(patternUniformValues(crossfade, 12.5, createTile(12, 0, 0)).u_scale[0]).toBeCloseTo(Math.SQRT2 / 16, 10);
    });

    test('splits a whole pixel coordinate into two 16 bit halves', () => {
        const values = patternUniformValues(crossfade, 14, createTile(14, 9001, 5003));

        expect(values.u_pixel_coord_upper).toEqual([(512 * 9001) >> 16, (512 * 5003) >> 16]);
        expect(values.u_pixel_coord_lower).toEqual([(512 * 9001) & 0xFFFF, (512 * 5003) & 0xFFFF]);
    });

    test('keeps the fraction a fractional pattern zoom gives the tile origin', () => {
        const [x, y] = pixelCoord(12.5, createTile(12, 1001, 2003));

        expect(x).toBeCloseTo(512 * Math.SQRT2 * 1001, 6);
        expect(y).toBeCloseTo(512 * Math.SQRT2 * 2003, 6);
    });

    test.each([18.5, 22.25])('lines adjacent tiles up across the antimeridian at pattern zoom %s', (patternZoom) => {
        const z = Math.floor(patternZoom);
        const west = createTile(z, Math.pow(2, z) - 1, 1, -1);
        const east = createTile(z, 0, 1);
        const tileSize = 512 * Math.pow(2, patternZoom - z);

        expect(pixelCoord(patternZoom, east)[0] - pixelCoord(patternZoom, west)[0]).toBeCloseTo(tileSize, 5);
    });
});
