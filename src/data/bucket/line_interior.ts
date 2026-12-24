import {EXTENT} from '../extent.ts';

import type Point from '@mapbox/point-geometry';
import type {CanonicalTileID} from '../../tile/tile_id.ts';
import type {subdividePolygon} from '../../render/subdivision.ts';

/** Longest vector `a_data` can store, in bytes scaled by the `EXTRUDE_SCALE` of the line bucket. */
const MAX_EXTRUDE_LENGTH = 2;

type Edge = {
    start: number;
    end: number;
    normalX: number;
    normalY: number;
};

function isClockwiseInTile(ring: Point[]): boolean {
    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        area += ring[j].x * ring[i].y - ring[i].x * ring[j].y;
    }
    return area > 0;
}

/**
 * Appends to the mesh of a polygon a ribbon along the outside of its rings, over which the shader fades the interior
 * out to antialias it. The ribbon repeats the vertices of the rings, and the shader moves the copies one pixel away.
 *
 * It lies outside so that it never covers the interior, which would show where that is translucent.
 * An edge along which the interior goes on to a pole gets no ribbon.
 *
 * @param polygon - the exterior ring and the holes the mesh was made from, holes winding the other way
 * @param mesh - the subdivided polygon, to which vertices and triangles are added
 * @returns the vectors to move the added vertices along, as x and y pairs in the order of these vertices
 */
export function addInteriorEdge(polygon: Point[][], canonical: CanonicalTileID, mesh: ReturnType<typeof subdividePolygon>): number[] {
    const {verticesFlattened: vertices, indicesTriangles, indicesLineList} = mesh;
    const outward = isClockwiseInTile(polygon[0]) ? 1 : -1;
    const north = canonical.y === 0;
    const south = canonical.y === (1 << canonical.z) - 1;
    const extrudes: number[] = [];

    for (const lines of indicesLineList) {
        const edges: Edge[] = [];
        for (let i = 0; i < lines.length; i += 2) {
            const start = lines[i];
            const end = lines[i + 1];
            if (start === end) continue;
            const dx = vertices[end * 2] - vertices[start * 2];
            const dy = vertices[end * 2 + 1] - vertices[start * 2 + 1];
            const scale = outward / Math.hypot(dx, dy);
            edges.push({start, end, normalX: dy * scale, normalY: -dx * scale});
        }

        const firstCopy = vertices.length / 2;
        for (let i = 0; i < edges.length; i++) {
            const {start, end, normalX, normalY} = edges[i];
            const previous = edges[(i || edges.length) - 1];
            const next = (i + 1) % edges.length;

            // The bisector of the two normals, as long as the corner needs for both sides to be one pixel wide
            const x = normalX + previous.normalX;
            const y = normalY + previous.normalY;
            const length = Math.hypot(x, y);
            const scale = length > 0 ? Math.min(2 / length, MAX_EXTRUDE_LENGTH) / length : 0;
            vertices.push(vertices[start * 2], vertices[start * 2 + 1]);
            extrudes.push(x * scale, y * scale);

            const startY = vertices[start * 2 + 1];
            const alongPole = startY === vertices[end * 2 + 1] && ((north && startY === 0) || (south && startY === EXTENT));
            if (alongPole || end !== edges[next].start) continue;
            indicesTriangles.push(start, end, firstCopy + i, firstCopy + i, end, firstCopy + next);
        }
    }
    return extrudes;
}
