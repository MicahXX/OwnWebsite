import {
    BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, MathUtils, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3,
} from "../../vendor/three.bundle.js?v=23";
import { Block } from "../world/blocks.js?v=23";
import { buildPart, KNIGHT_PARTS, KNIGHT_SCALE } from "../world/knight.js?v=23";
import { KNIGHT } from "../world/layout.js?v=23";
import { injectAir } from "./air.js?v=23";

const DOWN = new Vector3(0, -1, 0);
/** Length of an upper arm and of a forearm up to the middle of the fist. */
const ARM = 6;
const GRAVITY = 60;
/** Height above the letters from which he drops in. */
const DROP = 46;
const FLAMES = 20;
/** Seconds of the leap at the window: he is down, the cut begins, how long it takes. */
const LEAP = { crouch: 0.2, cut: 0.86, cutting: 0.13 };
const NIGHT = new Color(0.05, 0.055, 0.06);
const FIRELIGHT = new Color(0.95, 0.42, 0.15);

/** Alan from Nox Aeterna on top of the name. He is the way into the game. */
export class Knight {
    #world;
    #figure = new Group();
    #head;
    #sword;
    #arms;
    #cape;
    #flames;
    #spark;
    // A little light of his own, like the letters have, so the steel stays readable at night.
    #armour = Knight.#createArmour();
    #ember = new MeshBasicMaterial({ fog: false });
    #reach;
    #fall = 0;
    #squash = 0;
    #lift = 0;
    #turn = 0;
    #nod = 0;
    /** @type {{t: number, camera: object, from: Vector3}|null} */
    #leap = null;
    #landed = false;
    /** The visitor points at him: he lifts the sword and it catches fire. */
    noticed = false;
    /** He has been clicked and is on his way into the game. */
    called = false;
    /** Told whenever he has landed, because his shadow has to be drawn. */
    onLand = () => {};

    /**
     * @param {import("../world/VoxelWorld.js").VoxelWorld} world
     * @param {{calm: boolean}} options `calm` lets him stand there from the start instead of dropping in
     */
    constructor(world, { calm }) {
        this.#world = world;
        this.object = new Group();
        this.object.position.set(KNIGHT.x, KNIGHT.y + (calm ? 0 : DROP), KNIGHT.z);
        this.object.visible = false;
        this.#figure.scale.setScalar(KNIGHT_SCALE);
        this.object.add(this.#figure);

        const add = (name, parent, x = 0, y = 0, z = 0) => {
            const part = new Mesh(Knight.#geometry(name), this.#armour);
            part.position.set(x, y, z);
            part.castShadow = part.receiveShadow = true;
            parent.add(part);
            return part;
        };
        const body = add("body", this.#figure);
        this.#head = add("head", body, 0, 24, 0);
        this.#sword = add("sword", this.#figure);
        const scabbard = add("scabbard", body, 6, 13, -1);
        scabbard.rotation.set(0.75, 0, 0.22);
        this.#cape = ["cape", "cape", "capeEnd"].reduce((pieces, name) => {
            const above = pieces.at(-1);
            return [...pieces, above ? add(name, above, 0, -7, 0) : add(name, body, 0, 22, -3)];
        }, []);
        this.#arms = [-1, 1].map(side => ({ side, upper: add("upperArm", this.#figure), fore: add("foreArm", this.#figure) }));

        const flame = new BoxGeometry(1, 1, 1);
        this.#flames = Array.from({ length: FLAMES }, () => new Mesh(flame, new MeshBasicMaterial({ fog: false })));
        this.#flames.forEach(piece => this.#sword.add(piece));
        this.#spark = new Mesh(flame, this.#ember);
        this.#figure.add(this.#spark);

        this.#reach = new Mesh(new BoxGeometry(6, 10.5, 5));
        this.#reach.position.y = 5;
        this.#reach.visible = false;
        this.object.add(this.#reach);
    }

    /** Stands in the shared air; its own light brings out the colours instead of covering them. */
    static #createArmour() {
        const material = new MeshLambertMaterial({ vertexColors: true });
        material.onBeforeCompile = shader => {
            injectAir(shader);
            shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= diffuseColor.rgb;");
        };
        return material;
    }

    static #geometry(name) {
        const { positions, normals, cells, indices } = buildPart(KNIGHT_PARTS[name]);
        const geometry = new BufferGeometry();
        const colour = new Color();
        geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
        geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
        geometry.setAttribute("color", new BufferAttribute(new Float32Array(cells.flatMap(cell => colour.set(cell.colour).multiplyScalar(cell.shade).toArray())), 3));
        geometry.setIndex(indices);
        return geometry;
    }

    /** Whether the ray meets him before the given block distance. */
    isAt(raycaster, blockDistance = Infinity) {
        if (!this.object.visible) return false;
        const [hit] = raycaster.intersectObject(this.#reach, false);
        return Boolean(hit) && hit.distance < blockDistance + 0.5;
    }

    /** The place his burning sword lights up. */
    get fire() {
        const { x, y, z } = this.object.position;
        return { x: Math.floor(x), y: Math.round(y) + 3, z: Math.floor(z) + 2 };
    }

    /** Where his sword has met the window, -1 to 1 in both directions; null until then. */
    hit = null;

    /** He leaps off the letter at the window and strikes it. @param {import("../../vendor/three.bundle.js").PerspectiveCamera} camera */
    attack(camera) {
        this.called = true;
        this.#leap = { t: 0, camera, from: this.object.position.clone() };
    }

    /** Back on his letter as if nothing had happened. */
    rest() {
        this.#leap = this.hit = null;
        this.called = this.noticed = false;
        this.#lift = 0;
        this.object.position.set(KNIGHT.x, KNIGHT.y, KNIGHT.z);
        this.object.rotation.set(0, 0, 0);
    }

    /** One moment of the leap: he crouches, flies, hangs in the air with the sword behind his head, cuts. */
    #strike(dt, breath) {
        const leap = this.#leap;
        const { camera, from } = leap;
        leap.t += dt;
        const { smoothstep, lerp } = MathUtils;
        const crouch = smoothstep(leap.t, 0, LEAP.crouch) * (1 - smoothstep(leap.t, LEAP.crouch, LEAP.crouch + 0.1));
        const air = MathUtils.clamp((leap.t - LEAP.crouch) / (LEAP.cut - LEAP.crouch), 0, 1);
        const way = 1 - (1 - air) ** 2.1;
        const cut = MathUtils.clamp((leap.t - LEAP.cut) / LEAP.cutting, 0, 1) ** 1.6;
        const drawn = smoothstep(leap.t, LEAP.crouch, LEAP.cut - 0.12);

        // A place close before the lens, whatever part of the valley it looks at.
        const eye = camera.position;
        const at = new Vector3(0.02, -0.02, 0.5).unproject(camera).sub(eye).normalize().multiplyScalar(lerp(17, 14.5, cut)).add(eye);
        const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
        at.addScaledVector(up, -19 * KNIGHT_SCALE);
        const { position } = this.object;
        position.lerpVectors(from, at, way);
        position.y += Math.sin(way * Math.PI) * 7 - crouch * 0.6;
        const facing = eye.clone();
        facing.y = lerp(position.y, eye.y - 19 * KNIGHT_SCALE, way);
        this.object.lookAt(facing);
        this.object.rotateX(lerp(0, -0.12, drawn) + cut * 0.34);
        this.object.rotateZ(lerp(0, -0.22, drawn) + cut * 0.42);
        this.#figure.scale.set(1 + crouch * 0.10, 1 - crouch * 0.22, 1 + crouch * 0.10).multiplyScalar(KNIGHT_SCALE);

        // Grip and blade: from beside the helmet, back over the right shoulder, down across the glass.
        const lift = smoothstep(this.#lift, 0, 1);
        this.#sword.position.set(lerp(lerp(-5.5, -3.5, drawn), 1.5, cut), lerp(lerp(15 + lift * 1.5, 29, drawn), 17, cut), lerp(lerp(5.5, 2, drawn), 9.5, cut));
        this.#sword.rotation.set(lerp(lerp(-0.12, -0.95, drawn), 1.35, cut), 0, lerp(lerp(-(Math.PI - 0.16), -(Math.PI + 0.45), drawn), -(Math.PI - 0.75), cut));
        this.#sword.updateMatrix();
        for (const arm of this.#arms) this.#hold(arm, lerp(lift, 0.35, drawn), breath);
        this.#head.rotation.set(lerp(-0.05, 0.12, cut), 0, 0);
        this.#cape.forEach((piece, i) => piece.rotation.set((i ? 0.22 : 0.75) * smoothstep(air, 0, 0.35) + Math.sin(leap.t * 26 - i) * 0.09, 0, Math.sin(leap.t * 19 - i) * 0.05));

        if (cut < 1) return;
        this.object.updateMatrixWorld(true);
        const { x, y } = this.#sword.localToWorld(new Vector3(0, -11, 0)).project(camera);
        this.hit = { x: MathUtils.clamp(x, -0.5, 0.5), y: MathUtils.clamp(y, -0.5, 0.5) };
    }

    /**
     * @param {number} time seconds, stands still with reduced motion
     * @param {number} dt
     * @param {{x: number, y: number}} pointer offset from the screen centre, -1 to 1
     */
    update(time, dt, pointer) {
        if (!this.object.visible) return;
        if (!this.#leap) this.#stand(Math.min(dt, 1 / 20));
        const awake = this.noticed || this.called;
        this.#lift = MathUtils.damp(this.#lift, awake ? 1 : 0, awake ? 7 : 4, dt);
        const lift = MathUtils.smoothstep(this.#lift, 0, 1);
        const breath = Math.sin(time * 1.7);
        if (this.#leap) {
            this.#strike(Math.min(dt, 1 / 20), breath);
            this.#burn(time, Math.max(lift, 0.4), 0.55);
            return;
        }

        this.#turn = MathUtils.damp(this.#turn, awake ? 0 : MathUtils.clamp((pointer.x + 0.5) * 0.7, -0.6, 0.6), 4, dt);
        this.#nod = MathUtils.damp(this.#nod, awake ? -0.05 : MathUtils.clamp(0.1 + pointer.y * 0.25, -0.15, 0.3), 4, dt);
        this.#head.rotation.set(this.#nod, this.#turn, 0);
        this.#head.position.y = 24 + breath * 0.12;

        // From the point on the ground, in an arc past his right side, up beside the helmet.
        const arc = Math.sin(lift * Math.PI);
        this.#sword.position.set(-5.5 * lift - arc * 1.5, 15 + breath * 0.1 + lift * 1.5, 6 - lift * 0.5);
        this.#sword.rotation.set(-0.12 * lift, 0, (Math.PI - 0.16) * -lift);
        this.#sword.updateMatrix();
        for (const arm of this.#arms) this.#hold(arm, lift, breath);

        this.#cape.forEach((piece, i) => {
            const wind = Math.sin(time * 1.3 - i * 0.9) * 0.07 + Math.sin(time * 2.9 - i * 1.4) * 0.03;
            piece.rotation.set((i ? 0.05 : 0.1) + wind + Math.max(0, this.#fall) * 0.012, 0, Math.sin(time * 0.9 - i) * 0.03);
        });
        this.#burn(time, lift);
    }

    /** Gravity and the ground: he drops in, and falls further if somebody breaks the letter under him. */
    #stand(dt) {
        const { position } = this.object;
        let floor = Math.min(KNIGHT.y, Math.ceil(position.y));
        const solid = y => [-1, 0].some(x => [-1, 0].some(z => this.#world.get(KNIGHT.x + x, y, KNIGHT.z + z) !== Block.AIR));
        // Once the letter is whole again he is back on top of it.
        if (this.#landed && solid(Math.floor(position.y))) floor = KNIGHT.y;
        while (floor > 1 && !solid(floor - 1)) floor--;
        if (position.y > floor + 0.001) {
            this.#fall += GRAVITY * dt;
            position.y = Math.max(floor, position.y - this.#fall * dt);
            this.#landed = false;
        }
        if (position.y < floor) position.y = Math.min(floor, position.y + 40 * dt);
        if (position.y <= floor + 0.001 && !this.#landed) {
            this.#landed = position.y === floor;
            this.#squash = Math.min(1, this.#fall / 60);
            this.#fall = 0;
            this.onLand();
        }
        this.#squash = MathUtils.damp(this.#squash, 0, 9, dt);
        this.#figure.scale.set(1 + this.#squash * 0.12, 1 - this.#squash * 0.28, 1 + this.#squash * 0.12).multiplyScalar(KNIGHT_SCALE);
    }

    /** Bends an arm so that its fist closes around the grip. */
    #hold({ side, upper, fore }, lift, breath) {
        const shoulder = upper.position.set(side * 6.5, 21 + breath * 0.08, 0.5);
        const fist = new Vector3(side * 0.5 * (1 - lift), side < 0 ? 0.5 : 3, 0).applyMatrix4(this.#sword.matrix);
        const way = fist.clone().sub(shoulder);
        const reach = Math.min(way.length(), ARM * 2 - 0.1);
        way.normalize();
        // The elbow points down and out.
        const bend = new Vector3(side * 0.9, -1, -0.35);
        bend.addScaledVector(way, -bend.dot(way)).normalize();
        const elbow = shoulder.clone().addScaledVector(way, reach / 2).addScaledVector(bend, Math.sqrt(ARM * ARM - reach * reach / 4));
        upper.quaternion.setFromUnitVectors(DOWN, elbow.clone().sub(shoulder).normalize());
        fore.position.copy(elbow);
        fore.quaternion.setFromUnitVectors(DOWN, fist.sub(elbow).normalize());
    }

    /** The last spark circles him. While the sword is raised it is in the blade. */
    #burn(time, lift, glow = 1) {
        const angle = time * 0.8;
        this.#ember.color.setRGB(9, 4.2, 1.2);
        this.#armour.emissive.lerpColors(NIGHT, FIRELIGHT, glow * lift * (0.85 + Math.sin(time * 11) * 0.1 + Math.sin(time * 27) * 0.05));
        this.#spark.position.set(8.5 + Math.cos(angle) * 2, 25 + Math.sin(time * 1.4) * 1.5, 3 + Math.sin(angle) * 3);
        this.#spark.scale.setScalar((1.15 + Math.sin(time * 7) * 0.2) * Math.max(0.001, 1 - lift));
        this.#flames.forEach((piece, i) => {
            const share = i / FLAMES;
            const life = (time * 1.9 + i * 0.37) % 1;
            piece.visible = lift > 0.05;
            piece.position.set(Math.sin(i * 2.4 + time * 6) * 1.1, -3 - share * 12 - life * 1.5, Math.cos(i * 1.7 + time * 5) * 0.7);
            piece.scale.setScalar(lift * (1.7 - share * 0.5) * (1 - life * 0.65));
            piece.material.color.setRGB(7 - life * 3, 2.9 - life * 2, 0.7 - life * 0.55);
        });
    }
}
