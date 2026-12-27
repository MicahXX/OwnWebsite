import { BoxGeometry, InstancedMesh, MeshLambertMaterial, Object3D } from "../../vendor/three.bundle.js?v=19";
import { fbm, hash2 } from "../world/noise.js?v=19";
import { inAir } from "./air.js?v=19";

const CELL = 9;
const THICKNESS = 4;
const REACH = 330;
const ALTITUDE = 47;
const THRESHOLD = 0.36;
const SEED = 60;

/** Gap in the clouds, so the lake and the name stay visible from the summit. */
const isAboveLake = (x, z) => Math.hypot((x - 2) / 84, (z - 4) / 68) + (fbm(x / 22, z / 22, 2, 71) - 0.5) * 0.7 < 1;

/** Blocky sea of clouds that fills the valley below the summit. */
export class Clouds {
    constructor() {
        const matrices = [];
        const cube = new Object3D();
        for (let z = -REACH; z < REACH; z += CELL) {
            for (let x = -REACH; x < REACH; x += CELL) {
                const density = fbm(x / 60, z / 60, 3, SEED);
                if (density < THRESHOLD || isAboveLake(x, z)) continue;
                const height = THICKNESS * (1 + (density - THRESHOLD) * 13 + hash2(x, z, SEED) * 0.7);
                cube.position.set(x, height / 2, z);
                cube.scale.set(CELL, height, CELL);
                cube.updateMatrix();
                matrices.push(cube.matrix.clone());
            }
        }
        const material = inAir(new MeshLambertMaterial({ transparent: true }));
        this.object = new InstancedMesh(new BoxGeometry(1, 1, 1), material, matrices.length);
        matrices.forEach((matrix, i) => this.object.setMatrixAt(i, matrix));
        this.object.frustumCulled = false;
    }

    /** @param {import("./moods.js").Mood} mood */
    update(mood, time) {
        this.object.position.set(104 + Math.sin(time * 0.03) * 12, ALTITUDE - (1 - mood.fogSea) * 14, 88);
        this.object.material.color.copy(mood.fogSeaColor);
        this.object.material.opacity = mood.fogSea * 0.94;
        this.object.visible = mood.fogSea > 0.01;
    }
}
