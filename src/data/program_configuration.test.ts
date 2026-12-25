import {describe, expect, test} from 'vitest';
import {packPatternPositions} from './program_configuration.ts';

/** Reads the integers the way `_line_interior_pattern.vertex.glsl` does. */
function unpack(packed: number[]) {
    const [fromHigh, fromLow, toHigh, toLow] = packed.map(value => value >>> 26);
    return {
        from: packed.map(value => value & 0x1FFF),
        to: packed.map(value => (value >>> 13) & 0x1FFF),
        pixelRatioFrom: fromHigh / 4 + fromLow / 256,
        pixelRatioTo: toHigh / 4 + toLow / 256
    };
}

describe('packPatternPositions', () => {
    test('keeps both rectangles and both pixel ratios', () => {
        const from = [1, 2, 8190, 8191];
        const to = [8191, 0, 4095, 4096];
        const packed = packPatternPositions(from, to, 1, 2.5);

        expect(packed.every(value => value >= 0 && value <= 0xFFFFFFFF)).toBe(true);
        expect(unpack(packed)).toEqual({from, to, pixelRatioFrom: 1, pixelRatioTo: 2.5});
    });

    test('keeps a pixel ratio within two thousandths, above zero and below 16', () => {
        const {pixelRatioFrom, pixelRatioTo} = unpack(packPatternPositions([1, 1, 9, 9], [1, 1, 9, 9], 0.01, 40));

        expect(pixelRatioFrom).toBe(0.01171875);
        expect(pixelRatioTo).toBe(15.99609375);
        for (const ratio of [1.1, 2.033, 2.5]) {
            const read = unpack(packPatternPositions([1, 1, 9, 9], [1, 1, 9, 9], ratio, ratio));
            expect(Math.abs(read.pixelRatioFrom / ratio - 1)).toBeLessThan(0.002);
            expect(read.pixelRatioTo).toBe(read.pixelRatioFrom);
        }
    });
});
