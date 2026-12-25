import { BufferAttribute, BufferGeometry, Color } from "../../vendor/three.bundle.js?v=17";
import { Block, BLOCK_STYLE } from "./blocks.js?v=17";
import { SIZE } from "./layout.js?v=17";
import { hash2 } from "./noise.js?v=17";
import { VoxelWorld } from "./VoxelWorld.js?v=17";

export const CHUNK = 32;

/** Cube faces: outward normal n and the in-plane axes u, v with n = u × v. */
const FACES = [
    { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
    { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
    { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
    { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
/** Brightness for 0 to 3 open neighbours around a corner. */
const OCCLUSION = [0.42, 0.62, 0.82, 1];

const palette = Object.fromEntries(Object.entries(BLOCK_STYLE).map(([id, style]) => {
    const side = new Color(style.side);
    return [id, { side, top: style.top ? new Color(style.top) : side, jitter: style.jitter, glow: style.glow || style.shine ? 1 : 0 }];
}));

/**
 * Turns one chunk of the world into geometry: only faces that touch air, with
 * ambient occlusion baked into the colours and smoothed lamp light per corner.
 *
 * Attributes besides position/normal/color:
 * - `aLight`: lamp light, self-glow, and 1 for blocks of the name monument
 * - `aCell`: the column a vertex belongs to, used by the rise animation
 */
export function buildChunkGeometry(world, chunkX, chunkZ) {
    const positions = [];
    const normals = [];
    const colors = [];
    const lights = [];
    const cells = [];
    const indices = [];
    const x1 = Math.min(SIZE.x, chunkX + CHUNK);
    const z1 = Math.min(SIZE.z, chunkZ + CHUNK);
    const solid = (x, y, z) => world.get(x, y, z) !== Block.AIR;
    const occlusion = [0, 0, 0, 0];

    for (let y = 0; y < SIZE.y; y++) {
        for (let z = chunkZ; z < z1; z++) {
            for (let x = chunkX; x < x1; x++) {
                const block = world.blocks[VoxelWorld.index(x, y, z)];
                if (block === Block.AIR) continue;
                const style = palette[block];
                const shade = 1 + (hash2(x + y * 57, z - y * 131, 77) - 0.5) * 2 * style.jitter;

                for (const { n, u, v } of FACES) {
                    const ax = x + n[0];
                    const ay = y + n[1];
                    const az = z + n[2];
                    // Outer walls and the underside of the world are never seen.
                    if (ay < 0 || ax < 0 || az < 0 || ax >= SIZE.x || az >= SIZE.z || solid(ax, ay, az)) continue;

                    const base = positions.length / 3;
                    const color = n[1] === 1 ? style.top : style.side;
                    for (let i = 0; i < 4; i++) {
                        const [cu, cv] = CORNERS[i];
                        const su = cu ? 1 : -1;
                        const sv = cv ? 1 : -1;
                        const ux = u[0] * su, uy = u[1] * su, uz = u[2] * su;
                        const vx = v[0] * sv, vy = v[1] * sv, vz = v[2] * sv;
                        const sideU = solid(ax + ux, ay + uy, az + uz) ? 1 : 0;
                        const sideV = solid(ax + vx, ay + vy, az + vz) ? 1 : 0;
                        const corner = solid(ax + ux + vx, ay + uy + vy, az + uz + vz) ? 1 : 0;
                        const open = sideU && sideV ? 0 : 3 - sideU - sideV - corner;
                        occlusion[i] = open;

                        positions.push(
                            x + (n[0] > 0 ? 1 : 0) + u[0] * cu + v[0] * cv,
                            y + (n[1] > 0 ? 1 : 0) + u[1] * cu + v[1] * cv,
                            z + (n[2] > 0 ? 1 : 0) + u[2] * cu + v[2] * cv,
                        );
                        normals.push(n[0], n[1], n[2]);
                        const brightness = shade * (style.glow ? 1 : OCCLUSION[open]);
                        colors.push(color.r * brightness, color.g * brightness, color.b * brightness);

                        const lamp = lightAt(world, ax, ay, az)
                            + lightAt(world, ax + ux, ay + uy, az + uz)
                            + lightAt(world, ax + vx, ay + vy, az + vz)
                            + lightAt(world, ax + ux + vx, ay + uy + vy, az + uz + vz);
                        lights.push(lamp / 56, style.glow, block === Block.LETTER ? 1 : 0);
                        cells.push(x, z);
                    }
                    // Split the quad along the diagonal that keeps the shading symmetric.
                    if (occlusion[0] + occlusion[2] >= occlusion[1] + occlusion[3]) {
                        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
                    } else {
                        indices.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
                    }
                }
            }
        }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("normal", new BufferAttribute(new Int8Array(normals), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
    geometry.setAttribute("aLight", new BufferAttribute(new Float32Array(lights), 3));
    geometry.setAttribute("aCell", new BufferAttribute(new Uint16Array(cells), 2));
    geometry.setIndex(indices);
    return geometry;
}

function lightAt(world, x, y, z) {
    return VoxelWorld.inside(x, y, z) ? world.light[VoxelWorld.index(x, y, z)] : 0;
}
