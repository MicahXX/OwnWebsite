import { BoxGeometry, Group, InstancedMesh, MeshBasicMaterial, Object3D, PointLight, Vector3 } from "../../vendor/three.bundle.js?v=19";

const CUBE = 2.6;
const CAPACITY = 110;
const TOP = 178;
const BOTTOM = 52;
/** Strikes stay rare and pulse only twice, which keeps them far below flicker limits. */
const PAUSE = [4.5, 9];
const DURATION = 0.75;

/** Distant block-built lightning that lights up the sea of clouds from inside. */
export class Lightning {
    #bolt;
    #flash = new PointLight("#bdeef7", 0, 320, 0.9);
    #cube = new Object3D();
    #forward = new Vector3();
    #next = 2.5;
    #started = -10;

    constructor() {
        this.object = new Group();
        this.#bolt = new InstancedMesh(
            new BoxGeometry(CUBE, CUBE, CUBE),
            new MeshBasicMaterial({ color: "#d9f7fc", transparent: true, fog: false }),
            CAPACITY,
        );
        this.#bolt.frustumCulled = false;
        this.#bolt.visible = false;
        this.object.add(this.#bolt, this.#flash);
    }

    /**
     * @param {number} storm 0 to 1; strikes only happen near 1
     * @param {number} time seconds; standing still (reduced motion) means no lightning
     */
    update(storm, camera, time) {
        if (storm < 0.8) {
            this.#next = Math.max(this.#next, time + 1.2);
        } else if (time > this.#next) {
            this.#strike(camera);
            this.#started = time;
            this.#next = time + PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0]);
        }
        const age = time - this.#started;
        // Two pulses, the second one weaker and slowly fading.
        const power = age > DURATION ? 0 : age < 0.09 ? 1 : age < 0.17 ? 0.25 : 0.8 * (1 - (age - 0.17) / (DURATION - 0.17)) ** 2;
        this.#bolt.visible = power > 0.02;
        this.#bolt.material.opacity = Math.min(1, power * 1.4);
        this.#flash.intensity = power * storm * 420;
    }

    /** Builds a new bolt somewhere in the far part of the current view. */
    #strike(camera) {
        camera.getWorldDirection(this.#forward);
        const angle = Math.atan2(this.#forward.x, this.#forward.z) + (Math.random() - 0.62) * 0.75;
        const distance = 190 + Math.random() * 90;
        const x = camera.position.x + Math.sin(angle) * distance;
        const z = camera.position.z + Math.cos(angle) * distance;
        this.#flash.position.set(x, BOTTOM + 26, z);

        let count = 0;
        const branch = (startX, startY, startZ, drift, length) => {
            let bx = startX;
            let bz = startZ;
            let y = startY;
            for (let i = 0; i < length && y > BOTTOM && count < CAPACITY; i++) {
                this.#cube.position.set(bx, y, bz);
                this.#cube.updateMatrix();
                this.#bolt.setMatrixAt(count++, this.#cube.matrix);
                // Either step down or jump sideways; that makes the jagged outline.
                if (Math.random() < 0.6) y -= CUBE;
                else {
                    const step = Math.random() < 0.5 + drift ? CUBE : -CUBE;
                    bx += step * Math.cos(angle);
                    bz -= step * Math.sin(angle);
                    y -= CUBE * 0.5;
                }
                if (length > 40 && Math.random() < 0.06) branch(bx, y, bz, drift > 0 ? -0.4 : 0.4, 14);
            }
        };
        branch(x, TOP, z, (Math.random() - 0.5) * 0.3, 90);
        this.#bolt.count = count;
        this.#bolt.instanceMatrix.needsUpdate = true;
    }
}
