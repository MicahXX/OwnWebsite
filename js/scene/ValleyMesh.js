import { BufferGeometry, Group, Mesh } from "../../vendor/three.bundle.js?v=17";
import { buildChunkGeometry, CHUNK } from "../world/ChunkMesher.js?v=17";
import { SIZE } from "../world/layout.js?v=17";
import { breathe } from "./breathe.js?v=17";
import { createBlockDepthMaterial, createBlockMaterial } from "./riseMaterial.js?v=17";

/** Renders the voxel world as a grid of chunks and rebuilds only the edited ones. */
export class ValleyMesh {
    #world;
    #chunks = new Map();
    #dirty = new Set();

    constructor(world) {
        this.#world = world;
        this.object = new Group();
        const material = createBlockMaterial();
        const depthMaterial = createBlockDepthMaterial();
        for (let z = 0; z < SIZE.z; z += CHUNK) {
            for (let x = 0; x < SIZE.x; x += CHUNK) {
                const mesh = new Mesh(new BufferGeometry(), material);
                mesh.customDepthMaterial = depthMaterial;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                mesh.matrixAutoUpdate = false;
                // Blocks move far outside their bounds while the valley rises.
                mesh.frustumCulled = false;
                this.object.add(mesh);
                this.#chunks.set(`${x},${z}`, { mesh, x, z });
            }
        }
    }

    /**
     * Builds all chunks in small steps, so the page stays smooth meanwhile.
     * @param {(share: number) => void} onProgress gets the finished share, 0 to 1
     */
    async build(onProgress) {
        let done = 0;
        for (const { mesh, x, z } of this.#chunks.values()) {
            mesh.geometry = buildChunkGeometry(this.#world, x, z);
            onProgress(++done / this.#chunks.size);
            await breathe();
        }
    }

    /** Turns on culling once blocks no longer move. */
    settle() {
        for (const { mesh } of this.#chunks.values()) mesh.frustumCulled = true;
    }

    /** Marks every chunk within `reach` blocks of a point for rebuilding. */
    invalidate(x, z, reach = 1) {
        for (const [key, chunk] of this.#chunks) {
            if (x + reach >= chunk.x && x - reach < chunk.x + CHUNK && z + reach >= chunk.z && z - reach < chunk.z + CHUNK) {
                this.#dirty.add(key);
            }
        }
    }

    /** Rebuilds the marked chunks. Returns whether anything changed. */
    flush() {
        if (!this.#dirty.size) return false;
        for (const key of this.#dirty) {
            const { mesh, x, z } = this.#chunks.get(key);
            mesh.geometry.dispose();
            mesh.geometry = buildChunkGeometry(this.#world, x, z);
        }
        this.#dirty.clear();
        return true;
    }
}
