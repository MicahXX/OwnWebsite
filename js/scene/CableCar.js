import { BoxGeometry, Curve, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, TubeGeometry, Vector3 } from "../../vendor/three.bundle.js?v=19";
import { inAir } from "./air.js?v=19";

class CableCurve extends Curve {
    constructor(route, offset) {
        super();
        this.route = route;
        this.offset = offset;
    }

    getPoint(t, target = new Vector3()) {
        const { x, y, z } = this.route.pointAt(t);
        return target.set(x, y + 0.6, z + this.offset);
    }
}

/** The cabin on its cyan rope. Page scroll drives it, so visitors ride it up the mountain. */
export class CableCar {
    #route;
    #cabin;
    #glass = inAir(new MeshLambertMaterial({ color: "#8a6f3d", emissive: "#ff9d3f" }));

    constructor(route) {
        this.#route = route;
        this.object = new Group();
        const rope = new MeshBasicMaterial({ color: "#93dce8", fog: false });
        this.object.add(new Mesh(new TubeGeometry(new CableCurve(route, 0), 90, 0.09, 5), rope));
        this.#cabin = this.#createCabin();
        this.object.add(this.#cabin);
    }

    #createCabin() {
        const cabin = new Group();
        const paper = inAir(new MeshLambertMaterial({ color: "#f2f1ed" }));
        const accent = new MeshBasicMaterial({ color: "#93dce8" });
        const dark = inAir(new MeshLambertMaterial({ color: "#2b2b2e" }));
        const parts = [
            [paper, [6, 1.9, 4], [0, -7.2, 0]],
            [accent, [6.04, 0.25, 4.04], [0, -6.1, 0]],
            [this.#glass, [5.7, 1.9, 3.7], [0, -4.65, 0]],
            [paper, [6, 0.8, 4], [0, -3.3, 0]],
            [dark, [6.4, 0.4, 4.4], [0, -2.7, 0]],
            [dark, [0.4, 3, 0.4], [0, -1, 0]],
            [dark, [2.4, 0.5, 0.7], [0, 0.6, 0]],
            // Window posts at the corners and in the middle of each long side.
            ...[-2.85, 0, 2.85].flatMap(x => [-1.85, 1.85].map(z => [paper, [0.4, 1.9, 0.4], [x, -4.65, z]])),
        ];
        for (const [material, size, position] of parts) {
            const mesh = new Mesh(new BoxGeometry(...size), material);
            mesh.position.set(...position);
            mesh.castShadow = true;
            cabin.add(mesh);
        }
        return cabin;
    }

    /** Current cabin centre, used as a camera target. */
    positionAt(t) {
        const { x, y, z } = this.#route.pointAt(t);
        return new Vector3(x, y - 4.5, z);
    }

    update(t, time, lamps) {
        const { x, y, z } = this.#route.pointAt(t);
        const ahead = this.#route.pointAt(Math.min(1, t + 0.01));
        const behind = this.#route.pointAt(Math.max(0, t - 0.01));
        this.#cabin.position.set(x, y, z);
        this.#cabin.rotation.set(Math.sin(time * 0.9) * 0.025, Math.atan2(-(ahead.z - behind.z), ahead.x - behind.x), Math.sin(time * 0.7) * 0.02);
        this.#glass.emissiveIntensity = 0.4 + lamps * 1.5;
    }
}
