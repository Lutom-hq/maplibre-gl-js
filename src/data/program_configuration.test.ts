import {describe, expect, test} from 'vitest';
import {packPatternPositions} from './program_configuration.ts';

/** Reads the integers the way `_line_interior_pattern.vertex.glsl` does. */
function unpack(packed: number[]) {
    const [fromUnits, fromSixteenths, toUnits, toSixteenths] = packed.map(value => value >>> 28);
    return {
        from: packed.map(value => value & 0x3FFF),
        to: packed.map(value => (value >>> 14) & 0x3FFF),
        pixelRatioFrom: fromUnits + fromSixteenths / 16,
        pixelRatioTo: toUnits + toSixteenths / 16
    };
}

describe('packPatternPositions', () => {
    test('keeps both rectangles and both pixel ratios', () => {
        const from = [1, 2, 16382, 16383];
        const to = [16383, 0, 8191, 8192];
        const packed = packPatternPositions(from, to, 1, 2.5);

        expect(packed.every(value => value >= 0 && value <= 0xFFFFFFFF)).toBe(true);
        expect(unpack(packed)).toEqual({from, to, pixelRatioFrom: 1, pixelRatioTo: 2.5});
    });

    test('rounds a pixel ratio to a sixteenth and keeps it above zero and below 16', () => {
        const {pixelRatioFrom, pixelRatioTo} = unpack(packPatternPositions([1, 1, 9, 9], [1, 1, 9, 9], 0.01, 40));

        expect(pixelRatioFrom).toBe(0.0625);
        expect(pixelRatioTo).toBe(15.9375);
        expect(unpack(packPatternPositions([1, 1, 9, 9], [1, 1, 9, 9], 1.1, 1)).pixelRatioFrom).toBe(1.125);
    });
});
