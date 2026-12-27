import {
    BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, MathUtils, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3,
} from "../../vendor/three.bundle.js?v=20";
import { Block } from "../world/blocks.js?v=20";
import { buildPart, KNIGHT_PARTS, KNIGHT_SCALE } from "../world/knight.js?v=20";
import { KNIGHT } from "../world/layout.js?v=20";
import { injectAir } from "./air.js?v=20";

const DOWN = new Vector3(0, -1, 0);
/** Length of an upper arm and of a forearm up to the middle of the fist. */
const ARM = 6;
const GRAVITY = 60;
/** Height above the letters from which he drops in. */
const DROP = 46;
const FLAMES = 20;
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
    #landed = false;
    /** The visitor points at him: he lifts the sword and it catches fire. */
    noticed = false;
    /** He has been clicked and stays with his sword raised. */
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

    /** Middle of his chest in window pixels, for the way into the game. */
    screenPosition = { x: 0, y: 0 };

    /** @param {import("../../vendor/three.bundle.js").PerspectiveCamera} camera */
    locate(camera) {
        const at = this.object.position.clone();
        at.y += 4.5;
        at.project(camera);
        this.screenPosition = { x: (at.x + 1) / 2 * innerWidth, y: (1 - at.y) / 2 * innerHeight };
    }

    /**
     * @param {number} time seconds, stands still with reduced motion
     * @param {number} dt
     * @param {{x: number, y: number}} pointer offset from the screen centre, -1 to 1
     */
    update(time, dt, pointer) {
        if (!this.object.visible) return;
        this.#stand(Math.min(dt, 1 / 20));
        const awake = this.noticed || this.called;
        this.#lift = MathUtils.damp(this.#lift, awake ? 1 : 0, awake ? 7 : 4, dt);
        const lift = MathUtils.smoothstep(this.#lift, 0, 1);
        const breath = Math.sin(time * 1.7);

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
    #burn(time, lift) {
        const angle = time * 0.8;
        this.#ember.color.setRGB(9, 4.2, 1.2);
        this.#armour.emissive.lerpColors(NIGHT, FIRELIGHT, lift * (0.85 + Math.sin(time * 11) * 0.1 + Math.sin(time * 27) * 0.05));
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
