import { BoxGeometry, InstancedMesh, MeshLambertMaterial, Object3D } from "../../vendor/three.bundle.js?v=23";
import { inAir } from "./air.js?v=23";

const PUFFS = 7;
const LIFETIME = 9;

/** Chimney smoke: a few cubes per chimney that rise, grow and shrink away in a loop. */
export class Smoke {
    #chimneys;
    #cube = new Object3D();

    constructor(chimneys) {
        this.#chimneys = chimneys;
        const material = inAir(new MeshLambertMaterial({ color: "#8a93a0", transparent: true, opacity: 0.35 }));
        this.object = new InstancedMesh(new BoxGeometry(1, 1, 1), material, chimneys.length * PUFFS);
        this.object.frustumCulled = false;
    }

    update(time) {
        this.#chimneys.forEach((chimney, c) => {
            for (let i = 0; i < PUFFS; i++) {
                const age = ((time + c * 3.7 + (i / PUFFS) * LIFETIME) % LIFETIME) / LIFETIME;
                const size = Math.sin(Math.PI * Math.pow(age, 0.6)) * 1.5;
                this.#cube.position.set(chimney.x + age * age * 5 + Math.sin(age * 9 + c) * 0.4, chimney.y + age * 11, chimney.z);
                this.#cube.scale.setScalar(Math.max(0.001, size));
                this.#cube.updateMatrix();
                this.object.setMatrixAt(c * PUFFS + i, this.#cube.matrix);
            }
        });
        this.object.instanceMatrix.needsUpdate = true;
    }
}
