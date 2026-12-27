import {
    DirectionalLight, HemisphereLight, MathUtils, NoToneMapping, PCFShadowMap, PerspectiveCamera, Scene, Vector4,
} from "../../vendor/three.bundle.js?v=21";
import { airUniforms } from "./air.js?v=21";
import { SummitLight } from "./SummitLight.js?v=21";
import { CableCar } from "./CableCar.js?v=21";
import { CameraRig } from "./CameraRig.js?v=21";
import { Clouds } from "./Clouds.js?v=21";
import { createBackdrop } from "./createBackdrop.js?v=21";
import { createRenderer } from "./createRenderer.js?v=21";
import { Debris } from "./Debris.js?v=21";
import { Finish } from "./Finish.js?v=21";
import { Journey } from "./Journey.js?v=21";
import { Knight } from "./Knight.js?v=21";
import { Lake } from "./Lake.js?v=21";
import { LampGlow } from "./LampGlow.js?v=21";
import { Lightning } from "./Lightning.js?v=21";
import { ProjectScreens } from "./ProjectScreens.js?v=21";
import { blockUniforms, RISE_DURATION } from "./riseMaterial.js?v=21";
import { Sky } from "./Sky.js?v=21";
import { Shatter } from "./Shatter.js?v=21";
import { Smoke } from "./Smoke.js?v=21";
import { FallingSnow } from "./FallingSnow.js?v=21";
import { createStops } from "./stops.js?v=21";
import { ValleyMesh } from "./ValleyMesh.js?v=21";

const SHADOW_REACH = 150;
/** Phones redraw shadows and the mirror image less often than the picture itself. */
const COMPACT_SHADOW_INTERVAL = 4;
const COMPACT_MIRROR_INTERVAL = 2;
/** Preparing the graphics card ahead is optional; the first frame does whatever is left. */
const PREPARE_MS = 1200;

/** Longer steps would push flying blocks through the ground. */
const MAX_DEBRIS_STEP = 1 / 20;

/** Owns the renderer and everything drawn in the valley, and advances it frame by frame. */
export class ValleyScene {
    #valley;
    #compact;
    #settled = false;
    /** The window as glass, made as soon as the visitor shows interest in the knight. */
    #shatter = null;
    #breaking = false;
    #onBroken = () => {};
    #height = 1;
    #riseFrames = 0;
    #textSide = 0;
    /** Where the visitor points: position and strength of the carried light. */
    #spark = new Vector4(0, 0, 0, 0);
    /** Whether text covers the left part of the picture. */
    textBeside = false;
    /** Whether the window is large enough for the knight. */
    knightWanted = false;
    /** Pointer offset from the screen centre, -1 to 1. */
    pointer = { x: 0, y: 0 };

    /**
     * @param {HTMLCanvasElement} canvas
     * @param {ReturnType<import("../world/createValley.js").createValley>} valley
     * @param {{compact: boolean, instant: boolean, stops: string[], knight: {calm: boolean}|null}} options `compact` lowers detail
     *   for phones, `instant` skips the opening animation, `stops` names the camera stops in page order, `knight` puts Alan on the name
     */
    constructor(canvas, valley, { compact, instant, stops, knight = null }) {
        this.#valley = valley;
        this.#compact = compact;
        this.renderer = createRenderer(canvas);
        this.renderer.toneMapping = NoToneMapping;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = PCFShadowMap;
        this.renderer.shadowMap.autoUpdate = false;
        this.pixelRatio = Math.min(devicePixelRatio, compact ? 1.5 : 1.75);

        this.scene = new Scene();
        this.finish = new Finish(this.renderer, { samples: compact ? 2 : 4 });
        this.camera = new PerspectiveCamera(42, 1, 0.5, 1800);

        this.ambient = new HemisphereLight();
        this.light = this.#createLight();
        this.mesh = new ValleyMesh(valley.world);
        this.debris = new Debris(valley.world);
        this.glow = new LampGlow(valley.world);
        this.screens = new ProjectScreens(valley.terrain, this.renderer.capabilities.getMaxAnisotropy());
        this.cableCar = new CableCar(valley.route);
        this.rig = new CameraRig(this.camera, valley.terrain);
        const allStops = createStops(valley.terrain, this.cableCar);
        this.journey = new Journey(stops.map(name => allStops[name]));
        this.sky = new Sky();
        this.lake = new Lake({ resolution: compact ? 512 : 1024, interval: compact ? COMPACT_MIRROR_INTERVAL : 1 });
        this.clouds = new Clouds();
        this.beacon = new SummitLight(valley.terrain);
        this.lightning = new Lightning();
        this.smoke = new Smoke(valley.chimneys);
        this.snowfall = new FallingSnow(compact ? 900 : 2200);
        this.smoke.object.visible = false;
        this.cableCar.object.visible = false;

        this.knight = knight && new Knight(valley.world, knight);
        if (this.knight) {
            this.scene.add(this.knight.object);
            this.knight.onLand = () => { this.renderer.shadowMap.needsUpdate = true; };
        }

        const parts = [
            this.mesh, this.debris, this.glow, this.screens, this.cableCar, this.sky, this.lake, this.clouds, this.smoke, this.snowfall, this.beacon, this.lightning,
        ];
        this.scene.add(this.ambient, this.light, this.light.target, ...parts.map(part => part.object));
        blockUniforms.uRise.value = instant ? RISE_DURATION : 0;
    }

    /**
     * Builds the landscape and prepares the graphics card; call once before the first frame.
     * @param {(share: number) => void} onProgress gets the finished share of blocks, 0 to 1
     */
    async build(onProgress) {
        await this.mesh.build(onProgress);
        this.scene.add(await createBackdrop());
        // Prepared for the picture that the finishing pass reads, not for the canvas.
        this.renderer.setRenderTarget(this.finish.target);
        const compiled = this.renderer.compileAsync(this.scene, this.camera);
        this.renderer.setRenderTarget(null);
        // Some drivers never report that they are done, so this wait needs an end.
        await Promise.race([
            compiled,
            new Promise(resolve => { setTimeout(resolve, PREPARE_MS); }),
        ]);
    }

    #createLight() {
        const light = new DirectionalLight();
        light.castShadow = true;
        light.shadow.mapSize.setScalar(this.#compact ? 2048 : 4096);
        Object.assign(light.shadow.camera, {
            left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 10, far: 520,
        });
        light.shadow.normalBias = 0.12;
        light.shadow.bias = -0.0004;
        light.target.position.set(104, 25, 82);
        return light;
    }

    /**
     * @param {number} width
     * @param {number} height
     * @param {number} visibleHeight part of the height that browser bars leave free
     */
    resize(width, height, visibleHeight) {
        this.#height = height;
        this.renderer.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(width, height, false);
        this.finish.resize();
        this.rig.resize(width, height);
        this.journey.resize(this.camera.aspect, this.camera.fov, visibleHeight);
    }

    /** Lowers the rendering resolution one step when a device cannot keep up. */
    reduceQuality() {
        if (this.pixelRatio <= 0.75) return;
        this.pixelRatio = Math.max(0.75, this.pixelRatio * 0.8);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.finish.resize();
    }

    /** Rebuilds geometry, light halos and shadows after blocks were changed. */
    applyEdits() {
        if (!this.mesh.flush()) return;
        this.glow.refresh();
        this.renderer.shadowMap.needsUpdate = true;
    }

    /**
     * Draws one frame of the current journey state.
     * @param {{time: number, dt: number}} frame
     */
    render({ time, dt }) {
        if (this.#breaking) return this.#break(dt);
        this.#advanceRise(dt);
        const { ride, screens, mood } = this.journey.state;
        const { camera } = this;

        this.#fillAir(mood, time, dt);
        this.ambient.color.copy(mood.ambientSky);
        this.ambient.groundColor.copy(mood.ambientGround);
        this.ambient.intensity = mood.ambientPower;
        this.#aimLight(mood);
        blockUniforms.uLamps.value = mood.lamps;

        this.sky.update(mood, { camera, pixelRatio: this.pixelRatio });
        this.screens.update(screens);
        this.clouds.update(mood, time);
        this.beacon.update(mood.beacon, camera, time);
        this.lightning.update(mood.storm, camera, time);
        this.cableCar.update(ride, time, mood.lamps);
        this.smoke.update(time);
        const pixels = this.#height * this.pixelRatio;
        this.glow.update(camera, mood.lamps, pixels);
        this.snowfall.update(camera, time, mood.snow, pixels);
        this.debris.update(Math.min(dt, MAX_DEBRIS_STEP));
        this.#updateKnight(time, dt);
        this.renderer.setRenderTarget(this.finish.target);
        this.renderer.render(this.scene, camera);
        this.#textSide = MathUtils.damp(this.#textSide, this.textBeside ? 1 : 0, 6, dt);
        this.finish.render({ textSide: this.#textSide, time });
        if (!this.knight?.hit) return;
        // His sword is at the glass: from here on the window shows this picture until it breaks.
        this.#shatter.prepare();
        this.finish.render({ textSide: this.#textSide, time, target: this.#shatter.picture });
        this.#shatter.begin(this.knight.hit);
        this.#breaking = true;
    }

    /** The knight leaps at the window and breaks it. @param {() => void} onBroken told once nothing is left of it */
    breakOut(onBroken) {
        this.#shatter ??= new Shatter(this.renderer);
        this.#onBroken = onBroken;
        this.knight.attack(this.camera);
    }

    /** Puts everything back, the window and the knight. */
    mend() {
        this.#breaking = false;
        this.knight.rest();
    }

    #break(dt) {
        this.#shatter.render(Math.min(dt, MAX_DEBRIS_STEP));
        if (!this.#shatter.over) return;
        const done = this.#onBroken;
        this.#onBroken = () => {};
        done();
    }

    /** Lights the surroundings of a block, or lets the light go out when given nothing. */
    carrySpark(block) {
        if (!block) return void (this.#spark.w = 0);
        this.#spark.set(block.x + 0.5, block.y + 1.5, block.z + 0.5, 1);
    }

    /** He comes once the valley has settled, and leaves when the window gets too small for him. */
    #updateKnight(time, dt) {
        if (!this.knight) return;
        const here = this.#settled && this.knightWanted;
        if (here !== this.knight.object.visible) {
            this.knight.object.visible = here;
            this.renderer.shadowMap.needsUpdate = true;
        }
        if (this.knight.noticed) this.#shatter ??= new Shatter(this.renderer);
        this.knight.update(time, dt, this.pointer);
    }

    #fillAir(mood, time, dt) {
        const air = airUniforms;
        air.uTime.value = time;
        air.uTop.value.copy(mood.top);
        air.uHorizon.value.copy(mood.horizon);
        air.uGlow.value.copy(mood.glow);
        air.uGlowDirection.value.copy(mood.glowAt).normalize();
        air.uMoonLight.value.copy(mood.moonLight);
        air.uMoonDirection.value.copy(mood.moonAt).normalize();
        // Haze starts at the subject, however far away the camera has to stand.
        air.uHazeStart.value = this.camera.position.distanceTo(this.rig.target) * 0.9;
        air.uHazeDepth.value = mood.hazeDepth;
        air.uMist.value = mood.mist;

        const spark = air.uSpark.value;
        const { x, y, z, w } = this.#spark;
        // A new light starts where it is needed instead of flying in from the last place.
        if (spark.w < 0.02) spark.set(x, y, z, spark.w);
        const follow = 1 - Math.exp(-9 * dt);
        if (w > 0) spark.set(spark.x + (x - spark.x) * follow, spark.y + (y - spark.y) * follow, spark.z + (z - spark.z) * follow, spark.w);
        spark.w = MathUtils.damp(spark.w, w * (2.3 + Math.sin(time * 9) * 0.12 + Math.sin(time * 23) * 0.08), 5, dt);
    }

    #aimLight(mood) {
        const { light } = this;
        light.color.copy(mood.lightColor);
        light.intensity = mood.lightPower;
        const moved = light.position.clone().copy(light.target.position).addScaledVector(mood.light, 260 / mood.light.length());
        // Shadows are expensive, so they only refresh when the light has visibly moved.
        if (moved.distanceToSquared(light.position) > 0.4) {
            light.position.copy(moved);
            this.renderer.shadowMap.needsUpdate = true;
        }
    }

    #advanceRise(dt) {
        if (this.#settled) return;
        blockUniforms.uRise.value += dt;
        const finished = blockUniforms.uRise.value >= RISE_DURATION;
        const interval = this.#compact ? COMPACT_SHADOW_INTERVAL : 1;
        if (finished || this.#riseFrames++ % interval === 0) this.renderer.shadowMap.needsUpdate = true;
        if (!finished) return;
        this.#settled = true;
        this.mesh.settle();
        for (const part of [this.glow, this.screens, this.cableCar, this.smoke, this.beacon]) part.object.visible = true;
    }
}
