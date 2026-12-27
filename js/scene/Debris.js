import { BoxGeometry, Color, DynamicDrawUsage, InstancedMesh, MeshLambertMaterial, Object3D } from "../../vendor/three.bundle.js?v=20";
import { Block, BLOCK_STYLE } from "../world/blocks.js?v=20";
import { inAir } from "./air.js?v=20";

const CAPACITY = 700;
const GRAVITY = 26;
const LIFETIME = 2.6;

/** Pool of loose cubes thrown around by broken and blown-up blocks. */
export class Debris {
    #world;
    #particles = [];
    #next = 0;
    #cube = new Object3D();
    #color = new Color();

    constructor(world) {
        this.#world = world;
        this.object = new InstancedMesh(new BoxGeometry(1, 1, 1), inAir(new MeshLambertMaterial()), CAPACITY);
        this.object.instanceMatrix.setUsage(DynamicDrawUsage);
        this.object.frustumCulled = false;
        this.#cube.scale.setScalar(0);
        this.#cube.updateMatrix();
        for (let i = 0; i < CAPACITY; i++) {
            this.object.setMatrixAt(i, this.#cube.matrix);
            this.object.setColorAt(i, this.#color);
        }
    }

    /**
     * Throws cubes in the colour of a broken block.
     * @param {number} block
     * @param {number[]} position centre of the block
     * @param {number[]} push base velocity
     * @param {number} count
     */
    spawn(block, [x, y, z], [px, py, pz], count) {
        this.#color.set(BLOCK_STYLE[block].side);
        for (let i = 0; i < count; i++) {
            const jitter = () => Math.random() - 0.5;
            const slot = this.#next++ % CAPACITY;
            this.#particles[slot] = {
                x: x + jitter() * 0.6, y: y + jitter() * 0.6, z: z + jitter() * 0.6,
                vx: px + jitter() * 9, vy: py + 4 + Math.random() * 6, vz: pz + jitter() * 9,
                spin: jitter() * 14, size: 0.28 + Math.random() * 0.36, age: 0,
            };
            this.object.setColorAt(slot, this.#color);
        }
        this.object.instanceColor.needsUpdate = true;
    }

    /** Moves all loose cubes. Returns whether any are still in motion. */
    update(dt) {
        let active = false;
        this.#particles.forEach((p, slot) => {
            if (!p) return;
            p.age += dt;
            if (p.age > LIFETIME) {
                this.#particles[slot] = undefined;
                this.#cube.scale.setScalar(0);
            } else {
                active = true;
                p.vy -= GRAVITY * dt;
                const y = p.y + p.vy * dt;
                if (this.#world.get(Math.floor(p.x), Math.floor(y), Math.floor(p.z)) !== Block.AIR) {
                    p.vy = Math.abs(p.vy) * 0.35;
                    p.vx *= 0.6;
                    p.vz *= 0.6;
                } else {
                    p.y = y;
                }
                p.x += p.vx * dt;
                p.z += p.vz * dt;
                this.#cube.position.set(p.x, p.y, p.z);
                this.#cube.rotation.set(p.age * p.spin, p.age * p.spin * 0.7, 0);
                this.#cube.scale.setScalar(p.size * Math.min(1, (LIFETIME - p.age) * 2));
            }
            this.#cube.updateMatrix();
            this.object.setMatrixAt(slot, this.#cube.matrix);
            this.object.instanceMatrix.needsUpdate = true;
        });
        return active;
    }
}
