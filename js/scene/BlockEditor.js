import { Block } from "../world/blocks.js?v=20";

const LAMP_REACH = 15;
/** The valley repairs itself this long after the last broken block. */
const REPAIR_SECONDS = 6;

/** Breaks blocks, throws the pieces around and puts everything back a little later. */
export class BlockEditor {
    #world;
    #scene;
    #broken = [];
    #repairIn = 0;
    #needsRelight = false;

    /**
     * @param {import("../world/VoxelWorld.js").VoxelWorld} world
     * @param {import("./ValleyScene.js").ValleyScene} scene
     */
    constructor(world, scene) {
        this.#world = world;
        this.#scene = scene;
    }

    /** Breaks all blocks within `radius` of a cell and throws the pieces along `push`. */
    smash({ x: cx, y: cy, z: cz }, push, radius) {
        const reach = Math.ceil(radius);
        let brokeLamp = false;
        // The bottom layer stays, so nobody digs through the world.
        for (let y = Math.max(1, cy - reach); y <= cy + reach; y++) {
            for (let z = cz - reach; z <= cz + reach; z++) {
                for (let x = cx - reach; x <= cx + reach; x++) {
                    const block = this.#world.get(x, y, z);
                    if (block === Block.AIR || Math.hypot(x - cx, y - cy, z - cz) > radius) continue;
                    this.#world.set(x, y, z, Block.AIR);
                    brokeLamp ||= block === Block.LANTERN || block === Block.WINDOW;
                    this.#scene.debris.spawn(block, [x + 0.5, y + 0.5, z + 0.5], push, 5);
                }
            }
        }
        const area = { x: cx, z: cz, reach: brokeLamp ? LAMP_REACH : reach + 2 };
        this.#broken.push(area);
        this.#repairIn = REPAIR_SECONDS;
        this.#refresh(area);
    }

    update(dt) {
        if (this.#broken.length > 0 && (this.#repairIn -= dt) <= 0) {
            this.#world.restore();
            this.#broken.forEach(area => this.#refresh(area));
            this.#broken = [];
        }
        if (this.#needsRelight) {
            this.#world.relight();
            this.#needsRelight = false;
        }
        this.#scene.applyEdits();
    }

    #refresh({ x, z, reach }) {
        this.#needsRelight = true;
        this.#scene.mesh.invalidate(x, z, reach);
    }
}
