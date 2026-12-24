import {describe, expect, test} from 'vitest';
import Point from '@mapbox/point-geometry';
import {CanonicalTileID} from '../../tile/tile_id.ts';
import {subdividePolygon} from '../../render/subdivision.ts';
import {EXTENT} from '../extent.ts';
import {addInteriorEdge} from './line_interior.ts';

const middleTile = new CanonicalTileID(3, 4, 4);

const ring = (...coordinates: Array<[number, number]>) => [...coordinates, coordinates[0]].map(([x, y]) => new Point(x, y));
const square = (from: number, to: number) => ring([from, from], [to, from], [to, to], [from, to]);

/** Where each vertex of the ribbon goes, as `x,y` of the ring vertex followed by its direction. */
function ribbon(polygon: Point[][], canonical = middleTile) {
    const mesh = subdividePolygon(polygon, canonical, 1);
    const ringVertices = mesh.verticesFlattened.length / 2;
    const ringTriangles = mesh.indicesTriangles.length / 3;
    const extrudes = addInteriorEdge(polygon, canonical, mesh);
    const directions: Record<string, [number, number]> = {};
    for (let i = 0; i < extrudes.length; i += 2) {
        const vertex = ringVertices * 2 + i;
        directions[`${mesh.verticesFlattened[vertex]},${mesh.verticesFlattened[vertex + 1]}`] =
            [+extrudes[i].toFixed(3), +extrudes[i + 1].toFixed(3)];
    }
    return {directions, triangles: mesh.indicesTriangles.length / 3 - ringTriangles};
}

describe('addInteriorEdge', () => {
    const outwards = {'100,100': [-1, -1], '200,100': [1, -1], '200,200': [1, 1], '100,200': [-1, 1]};

    test('surrounds a ring on its outside, whichever way it winds', () => {
        expect(ribbon([square(100, 200)])).toEqual({directions: outwards, triangles: 8});
        expect(ribbon([square(100, 200).reverse()])).toEqual({directions: outwards, triangles: 8});
    });

    test('grows into holes', () => {
        const {directions} = ribbon([square(0, 400), square(100, 200).reverse()]);
        expect(directions).toMatchObject({'100,100': [1, 1], '200,100': [-1, 1], '200,200': [-1, -1], '100,200': [1, -1]});
    });

    test('keeps an acute corner within what a vertex can store', () => {
        const {directions} = ribbon([ring([0, 0], [1000, 10], [0, 20])]);
        expect(directions['1000,10']).toEqual([2, 0]);
    });

    test('leaves out the edge from which the interior goes on to a pole', () => {
        const wholeTile = [square(0, EXTENT)];
        expect(ribbon(wholeTile, new CanonicalTileID(1, 0, 0)).triangles).toBe(6);
        expect(ribbon(wholeTile, new CanonicalTileID(1, 0, 1)).triangles).toBe(6);
        expect(ribbon(wholeTile, new CanonicalTileID(0, 0, 0)).triangles).toBe(4);
        expect(ribbon(wholeTile, middleTile).triangles).toBe(8);
    });
});
