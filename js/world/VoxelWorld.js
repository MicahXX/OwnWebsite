import { Block, BLOCK_STYLE } from "./blocks.js?v=20";
import { SIZE } from "./layout.js?v=20";

const STRIDE_Z = SIZE.x;
const STRIDE_Y = SIZE.x * SIZE.z;
const NEIGHBOURS = [1, -1, STRIDE_Z, -STRIDE_Z, STRIDE_Y, -STRIDE_Y];

/** Block storage with flood-filled lamp light and ray queries. Knows nothing about rendering. */
export class VoxelWorld {
    constructor() {
        this.blocks = new Uint8Array(SIZE.x * SIZE.y * SIZE.z);
        /** Lamp light per cell, 0 (none) to 14 (next to a lantern). */
        this.light = new Uint8Array(this.blocks.length);
        /** Indices of all light-emitting blocks. */
        this.emitters = new Set();
        this.original = null;
    }

    static index(x, y, z) {
        return y * STRIDE_Y + z * STRIDE_Z + x;
    }

    static inside(x, y, z) {
        return x >= 0 && y >= 0 && z >= 0 && x < SIZE.x && y < SIZE.y && z < SIZE.z;
    }

    get(x, y, z) {
        return VoxelWorld.inside(x, y, z) ? this.blocks[VoxelWorld.index(x, y, z)] : Block.AIR;
    }

    set(x, y, z, block) {
        if (!VoxelWorld.inside(x, y, z)) return;
        const index = VoxelWorld.index(x, y, z);
        this.blocks[index] = block;
        if (BLOCK_STYLE[block]?.glow) this.emitters.add(index);
        else this.emitters.delete(index);
    }

    /** Fills an inclusive box. */
    fill(x0, y0, z0, x1, y1, z1, block) {
        for (let y = y0; y <= y1; y++)
            for (let z = z0; z <= z1; z++)
                for (let x = x0; x <= x1; x++) this.set(x, y, z, block);
    }

    /** Remembers the current state so {@link restore} can undo every later edit. */
    snapshot() {
        this.original = this.blocks.slice();
    }

    restore() {
        this.blocks.set(this.original);
        this.emitters.clear();
        for (let i = 0; i < this.blocks.length; i++) {
            if (BLOCK_STYLE[this.blocks[i]]?.glow) this.emitters.add(i);
        }
    }

    /** Spreads lamp light from every emitter through the air, one level lost per block. */
    relight() {
        const { light, blocks } = this;
        light.fill(0);
        let frontier = [];
        for (const index of this.emitters) {
            light[index] = BLOCK_STYLE[blocks[index]].glow;
            frontier.push(index);
        }
        while (frontier.length) {
            const next = [];
            for (const index of frontier) {
                const level = light[index] - 1;
                if (level <= 0) continue;
                const x = index % STRIDE_Z;
                for (const step of NEIGHBOURS) {
                    if ((step === 1 && x === SIZE.x - 1) || (step === -1 && x === 0)) continue;
                    const target = index + step;
                    if (target < 0 || target >= blocks.length || blocks[target] !== Block.AIR || light[target] >= level) continue;
                    light[target] = level;
                    next.push(target);
                }
            }
            frontier = next;
        }
    }

    /**
     * Walks a ray cell by cell and returns the first block hit.
     * @param {{x:number,y:number,z:number}} origin
     * @param {{x:number,y:number,z:number}} direction normalised
     * @param {number} maxDistance
     * @returns {{x:number,y:number,z:number,normal:number[],distance:number}|null}
     */
    raycast(origin, direction, maxDistance) {
        const from = [origin.x, origin.y, origin.z];
        const dir = [direction.x, direction.y, direction.z];
        const cell = from.map(Math.floor);
        const step = dir.map(Math.sign);
        const delta = dir.map(d => (d ? Math.abs(1 / d) : Infinity));
        const side = dir.map((d, i) => (d > 0 ? cell[i] + 1 - from[i] : from[i] - cell[i]) * delta[i]);
        for (let i = 0; i < 3; i++) if (!dir[i]) side[i] = Infinity;
        let distance = 0;
        let axis = 1;
        while (distance < maxDistance) {
            if (this.get(cell[0], cell[1], cell[2]) !== Block.AIR) {
                const normal = [0, 0, 0];
                normal[axis] = -step[axis];
                return { x: cell[0], y: cell[1], z: cell[2], normal, distance };
            }
            axis = side[0] < side[1] ? (side[0] < side[2] ? 0 : 2) : (side[1] < side[2] ? 1 : 2);
            distance = side[axis];
            side[axis] += delta[axis];
            cell[axis] += step[axis];
        }
        return null;
    }
}
