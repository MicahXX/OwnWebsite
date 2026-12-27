import { hash2 } from "./noise.js?v=20";

/**
 * Alan, the knight of Nox Aeterna, built from small blocks. Every part is a list of boxes
 * `[x0, y0, z0, x1, y1, z1, colour]` around its own joint; the upper bounds are not included.
 * +z is his front, y is up, and his feet stand on 0. Later boxes replace earlier ones, `null` cuts blocks away.
 */

/** Edge length of one of his blocks, in blocks of the valley. */
export const KNIGHT_SCALE = 0.28;

const STEEL = "#aab2ba", BRIGHT = "#dfe5ea", SHADE = "#6f7881", DARK = "#3a4047", SLIT = "#07090b";
const BELT = "#8c2f22", LEATHER = "#5b3524", CLOTH = "#7a2f22", CLOTH_SHADE = "#5a231b", GOLD = "#b98f4a";

const leg = side => [
    [side - 2, 0, -2, side + 2, 2, 4, SHADE],
    [side - 2, 2, -2, side + 2, 6, 2, STEEL],
    [side - 1, 2, 2, side + 1, 6, 3, BRIGHT],
    [side - 2, 6, -2, side + 2, 8, 3, BRIGHT],
    [side - 2, 8, -2, side + 2, 11, 2, STEEL],
];

export const KNIGHT_PARTS = Object.freeze({
    body: [
        ...leg(-3), ...leg(3),
        // Skirt of plates, cloth between the legs, belt.
        [-5, 10, -3, 5, 12, 3, SHADE], [-5, 12, -3, 5, 13, 3, STEEL],
        [-1, 6, 2, 1, 13, 3, CLOTH], [-5, 13, -3, 5, 14, 3, BELT], [-1, 13, 3, 1, 14, 4, GOLD],
        // Breastplate with its ridge.
        [-4, 14, -3, 4, 16, 3, STEEL], [-5, 16, -3, 5, 22, 3, STEEL], [-3, 17, 3, 3, 21, 4, STEEL], [0, 15, 3, 1, 22, 4, BRIGHT],
        [-3, 21, 3, 3, 22, 4, SHADE],
        // Shoulders in three plates, the collar.
        ...[-8, 5].flatMap(x => [[x, 18, -3, x + 3, 20, 3, SHADE], [x, 20, -3, x + 3, 22, 3, STEEL], [x + (x < 0 ? 1 : 0), 22, -2, x + (x < 0 ? 3 : 2), 23, 2, BRIGHT]]),
        [-4, 22, -3, 4, 24, 3, SHADE], [-3, 23, 2, 3, 24, 4, DARK],
    ],
    head: [
        [-3, 0, -3, 3, 7, 3, STEEL], [-2, 7, -2, 2, 8, 2, STEEL], [-2, 0, 3, 2, 3, 4, SHADE], [-3, 0, 2, 3, 3, 3, SHADE],
        [-3, 3, 2, 3, 5, 3, SLIT], [-3, 5, 3, 3, 6, 4, BRIGHT], [-1, 0, 3, 1, 5, 4, STEEL], [-3, 3, -3, 3, 4, 2, SHADE],
        [0, 6, -3, 1, 8, 3, BRIGHT],
        ...[[-3, -3], [2, -3], [-3, 2], [2, 2]].map(([x, z]) => [x, 6, z, x + 1, 8, z + 1, null]),
    ],
    upperArm: [[-1.5, -6, -1.5, 1.5, 0, 1.5, STEEL], [-1.5, -7, -1.5, 1.5, -5, 1.5, BRIGHT]],
    foreArm: [[-1.5, -4, -1.5, 1.5, 0, 1.5, STEEL], [-1.5, -5, -1.5, 1.5, -4, 1.5, BRIGHT], [-1.5, -7, -1.5, 1.5, -5, 1.5, DARK]],
    /** The grip is the joint; the blade points down. */
    sword: [
        [-0.5, -1, -0.5, 0.5, 4, 0.5, LEATHER], [-1, 4, -1, 1, 6, 1, GOLD], [-4, -2, -0.5, 4, -1, 0.5, BRIGHT],
        [-1, -14, -0.5, 1, -2, 0.5, BRIGHT], [-0.5, -15, -0.5, 0.5, -14, 0.5, BRIGHT],
    ],
    scabbard: [[-1, -15, -1, 1, 0, 1, LEATHER], [-1, -2, -1, 1, 0, 1, STEEL], [-1, -16, -1, 1, -13, 1, STEEL]],
    /** Three pieces hanging from each other. */
    cape: [[-7, -7, -1, 7, 0, 0, CLOTH], [-5, -7, -1, -4, 0, 0, CLOTH_SHADE], [-1, -7, -1, 0, 0, 0, CLOTH_SHADE], [4, -7, -1, 5, 0, 0, CLOTH_SHADE]],
    capeEnd: [
        [-7, -7, -1, 7, 0, 0, CLOTH], [-5, -7, -1, -4, 0, 0, CLOTH_SHADE], [-1, -7, -1, 0, 0, 0, CLOTH_SHADE], [4, -7, -1, 5, 0, 0, CLOTH_SHADE],
        [-7, -7, -1, -6, -4, 0, null], [-3, -7, -1, -1, -6, 0, null], [2, -7, -1, 4, -5, 0, null], [6, -7, -1, 7, -5, 0, null],
    ],
});

const SIDES = [
    [[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];

/**
 * Turns a part into the visible faces of its blocks.
 * @param {(number|string|null)[][]} boxes
 * @returns {{positions: number[], normals: number[], cells: {colour: string, shade: number}[], indices: number[]}}
 *   `cells` has one entry per corner
 */
export function buildPart(boxes) {
    const blocks = new Map();
    for (const [x0, y0, z0, x1, y1, z1, colour] of boxes) {
        for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) {
            if (colour) blocks.set(`${x},${y},${z}`, { x, y, z, colour });
            else blocks.delete(`${x},${y},${z}`);
        }
    }
    const positions = [], normals = [], cells = [], indices = [];
    for (const { x, y, z, colour } of blocks.values()) {
        const shade = 0.92 + hash2(x * 7 + z * 3, y * 5 + z, 5) * 0.16;
        for (const [normal, corners] of SIDES) {
            if (blocks.has(`${x + normal[0]},${y + normal[1]},${z + normal[2]}`)) continue;
            const first = positions.length / 3;
            for (const [cx, cy, cz] of corners) {
                positions.push(x + cx, y + cy, z + cz);
                normals.push(...normal);
                cells.push({ colour, shade });
            }
            indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
        }
    }
    return { positions, normals, cells, indices };
}
