import { BufferAttribute, BufferGeometry, Color, Mesh } from "../../vendor/three.bundle.js?v=21";
import { SIZE } from "../world/layout.js?v=21";
import { hash2 } from "../world/noise.js?v=21";
import { Terrain } from "../world/Terrain.js?v=21";
import { breathe } from "./breathe.js?v=21";
import { createBlockMaterial } from "./riseMaterial.js?v=21";

/** Rings around the detailed world: blocks get coarser with distance. */
const RINGS = [
    { cell: 4, inner: 0, outer: 96, wooded: true },
    { cell: 8, inner: 96, outer: 448, wooded: false },
];
const LAYER = 2;

const SNOW = new Color("#8a929e");
const ROCK = new Color("#4b4f56");
const FOREST = new Color("#35403f");
const MEADOW = new Color("#414a47");
const NEEDLES = new Color("#2f3b3a");
const FROSTED = new Color("#85909b");

/** Collects quads in the attribute layout of the block material. */
class QuadBuilder {
    #positions = [];
    #normals = [];
    #colors = [];
    #cells = [];
    #indices = [];

    add(corners, normal, color, shade, x, z) {
        const base = this.#positions.length / 3;
        for (const corner of corners) {
            this.#positions.push(...corner);
            this.#normals.push(...normal);
            this.#colors.push(color.r * shade, color.g * shade, color.b * shade);
            this.#cells.push(x, z);
        }
        this.#indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    /** Box without a bottom. `floors` gives the lower edge per side: +x, -x, +z, -z. */
    addBox([x0, z0, x1, z1], y, floors, top, side, shade, cellX, cellZ) {
        const [east, west, south, north] = floors;
        this.add([[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], [0, 1, 0], top, shade, cellX, cellZ);
        if (east < y) this.add([[x1, east, z1], [x1, east, z0], [x1, y, z0], [x1, y, z1]], [1, 0, 0], side, shade, cellX, cellZ);
        if (west < y) this.add([[x0, west, z0], [x0, west, z1], [x0, y, z1], [x0, y, z0]], [-1, 0, 0], side, shade, cellX, cellZ);
        if (south < y) this.add([[x0, south, z1], [x1, south, z1], [x1, y, z1], [x0, y, z1]], [0, 0, 1], side, shade, cellX, cellZ);
        if (north < y) this.add([[x1, north, z0], [x0, north, z0], [x0, y, z0], [x1, y, z0]], [0, 0, -1], side, shade, cellX, cellZ);
    }

    build() {
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new BufferAttribute(new Float32Array(this.#positions), 3));
        geometry.setAttribute("normal", new BufferAttribute(new Int8Array(this.#normals), 3));
        geometry.setAttribute("color", new BufferAttribute(new Float32Array(this.#colors), 3));
        geometry.setAttribute("aLight", new BufferAttribute(new Float32Array(this.#positions.length), 3));
        geometry.setAttribute("aCell", new BufferAttribute(new Float32Array(this.#cells), 2));
        geometry.setIndex(this.#indices);
        return geometry;
    }
}

/** Simplified spruce: three stacked boxes. */
function addTree(builder, x, y, z, height, frosted) {
    const top = frosted ? FROSTED : NEEDLES;
    for (const [radius, from, to] of [[1.7, 0.12, 0.45], [1.2, 0.45, 0.75], [0.6, 0.75, 1]]) {
        const floor = y + height * from;
        const box = [x - radius, z - radius, x + radius, z + radius];
        builder.addBox(box, y + height * to, [floor, floor, floor, floor], top, NEEDLES, 0.85 + hash2(x, z, 3) * 0.25, x, z);
    }
}

async function addRing(builder, { cell, inner, outer, wooded }) {
    const heightAt = (x, z) => Math.floor(Terrain.elevation(x + cell / 2, z + cell / 2) / LAYER) * LAYER;
    const covered = (x, z) => x >= -inner && x + cell <= SIZE.x + inner && z >= -inner && z + cell <= SIZE.z + inner;
    for (let z = -outer; z < SIZE.z + outer; z += cell) {
        await breathe();
        for (let x = -outer; x < SIZE.x + outer; x += cell) {
            if (covered(x, z)) continue;
            const y = heightAt(x, z);
            const shade = 0.88 + hash2(x, z, 5) * 0.2;
            const snowy = y > 30 + hash2(x, z, 6) * 14;
            const forest = hash2(x >> 4, z >> 4, 7) < 0.72;
            const top = snowy ? SNOW : forest ? FOREST : MEADOW;
            const floors = [heightAt(x + cell, z), heightAt(x - cell, z), heightAt(x, z + cell), heightAt(x, z - cell)];
            const steep = y - Math.min(...floors) > cell * 1.5;
            // One extra layer of depth hides gaps where two rings meet.
            builder.addBox([x, z, x + cell, z + cell], y, floors.map(floor => (floor < y ? floor - LAYER : floor)), top, steep || y > 44 ? ROCK : top, shade, x, z);
            const inOpeningView = z > SIZE.z - 30 && Math.abs(x - 104) < 78;
            if (wooded && forest && !steep && y < 60 && !inOpeningView && hash2(x, z, 8) < 0.42) {
                addTree(builder, x + 1 + hash2(x, z, 9) * 2, y, z + 1 + hash2(x, z, 10) * 2, 8 + hash2(x, z, 11) * 6, y > 18);
            }
        }
    }
}

/**
 * Distant mountains made of large blocks. They continue the valley's height
 * function outwards, which hides the edge of the detailed world.
 */
export async function createBackdrop() {
    const builder = new QuadBuilder();
    for (const ring of RINGS) await addRing(builder, ring);
    const mesh = new Mesh(builder.build(), createBlockMaterial());
    mesh.frustumCulled = false;
    return mesh;
}
