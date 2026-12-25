import { MathUtils, Vector2, Vector3 } from "../../vendor/three.bundle.js?v=18";

const FOV_WIDE = 42;
const FOV_TALL = 58;
const MIN_CLEARANCE = 4;

/** Places the camera on an orbit around a subject and adds idle sway and pointer parallax. */
export class CameraRig {
    #camera;
    #terrain;
    #size = new Vector2(1, 1);
    #sway = new Vector2();
    target = new Vector3();

    constructor(camera, terrain) {
        this.#camera = camera;
        this.#terrain = terrain;
    }

    resize(width, height) {
        this.#size.set(width, height);
        this.#camera.aspect = width / height;
        this.#camera.fov = MathUtils.lerp(FOV_TALL, FOV_WIDE, MathUtils.smoothstep(this.#camera.aspect, 0.7, 1.3));
        this.#camera.updateProjectionMatrix();
    }

    /**
     * @param {{target: Vector3, yaw: number, pitch: number, distance: number, anchorX: number, anchorY: number}} orbit
     * @param {Vector2} pointer pointer offset from the centre, -1 to 1
     * @param {number} time seconds
     * @param {number} dt seconds
     */
    follow({ target, yaw, pitch, distance, anchorX, anchorY }, pointer, time, dt) {
        this.#sway.x = MathUtils.damp(this.#sway.x, pointer.x, 3, dt);
        this.#sway.y = MathUtils.damp(this.#sway.y, pointer.y, 3, dt);
        const azimuth = MathUtils.degToRad(yaw + this.#sway.x * 4 + Math.sin(time * 0.17) * 1.2);
        const elevation = MathUtils.degToRad(pitch - this.#sway.y * 2 + Math.sin(time * 0.23) * 0.4);

        this.target.copy(target);
        const { position: eye } = this.#camera;
        eye.set(
            target.x + Math.sin(azimuth) * Math.cos(elevation) * distance,
            target.y + Math.sin(elevation) * distance,
            target.z + Math.cos(azimuth) * Math.cos(elevation) * distance,
        );
        eye.y = Math.max(eye.y, this.#groundBelow(eye.x, eye.z) + MIN_CLEARANCE);
        this.#camera.lookAt(target);
        this.#frame(anchorX, anchorY);
    }

    /** Shifts the picture so the subject sits off-centre next to the text. */
    #frame(x, y) {
        const { x: width, y: height } = this.#size;
        this.#camera.setViewOffset(width, height, (-x * width) / 2, (y * height) / 2, width, height);
    }

    /** Average ground height in a small neighbourhood, which keeps the clamp smooth. */
    #groundBelow(x, z) {
        let sum = 0;
        for (let dz = -4; dz <= 4; dz += 4) for (let dx = -4; dx <= 4; dx += 4) sum += this.#terrain.at(x + dx, z + dz);
        return sum / 9;
    }
}
