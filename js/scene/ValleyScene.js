import {
    Color, DirectionalLight, Fog, HemisphereLight, NoToneMapping, PCFShadowMap, PerspectiveCamera, Scene,
} from "../../vendor/three.bundle.js?v=18";
import { SummitLight } from "./SummitLight.js?v=18";
import { CableCar } from "./CableCar.js?v=18";
import { CameraRig } from "./CameraRig.js?v=18";
import { Clouds } from "./Clouds.js?v=18";
import { createBackdrop } from "./createBackdrop.js?v=18";
import { createRenderer } from "./createRenderer.js?v=18";
import { Debris } from "./Debris.js?v=18";
import { Journey } from "./Journey.js?v=18";
import { Lake } from "./Lake.js?v=18";
import { LampGlow } from "./LampGlow.js?v=18";
import { Lightning } from "./Lightning.js?v=18";
import { ProjectScreens } from "./ProjectScreens.js?v=18";
import { blockUniforms, RISE_DURATION } from "./riseMaterial.js?v=18";
import { Sky } from "./Sky.js?v=18";
import { Smoke } from "./Smoke.js?v=18";
import { FallingSnow } from "./FallingSnow.js?v=18";
import { createStops } from "./stops.js?v=18";
import { ValleyMesh } from "./ValleyMesh.js?v=18";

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
    #height = 1;
    #riseFrames = 0;

    /**
     * @param {HTMLCanvasElement} canvas
     * @param {ReturnType<import("../world/createValley.js").createValley>} valley
     * @param {{compact: boolean, instant: boolean, stops: string[]}} options `compact` lowers detail for phones,
     *   `instant` skips the opening animation, `stops` names the camera stops in page order
     */
    constructor(canvas, valley, { compact, instant, stops }) {
        this.#valley = valley;
        this.#compact = compact;
        this.renderer = createRenderer(canvas);
        this.renderer.toneMapping = NoToneMapping;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = PCFShadowMap;
        this.renderer.shadowMap.autoUpdate = false;
        this.pixelRatio = Math.min(devicePixelRatio, compact ? 1.5 : 1.75);

        this.scene = new Scene();
        this.scene.fog = new Fog(new Color(), 100, 600);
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
        // Some drivers never report that they are done, so this wait needs an end.
        await Promise.race([
            this.renderer.compileAsync(this.scene, this.camera),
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
        this.rig.resize(width, height);
        this.journey.resize(this.camera.aspect, this.camera.fov, visibleHeight);
    }

    /** Lowers the rendering resolution one step when a device cannot keep up. */
    reduceQuality() {
        if (this.pixelRatio <= 0.75) return;
        this.pixelRatio = Math.max(0.75, this.pixelRatio * 0.8);
        this.renderer.setPixelRatio(this.pixelRatio);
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
        this.#advanceRise(dt);
        const { ride, screens, mood } = this.journey.state;
        const { camera } = this;

        this.scene.fog.color.copy(mood.horizon);
        // Fog starts behind the subject, however far away the camera has to stand.
        const reach = camera.position.distanceTo(this.rig.target);
        this.scene.fog.near = reach + 40;
        this.scene.fog.far = reach + 560;
        this.ambient.color.copy(mood.ambientSky);
        this.ambient.groundColor.copy(mood.ambientGround);
        this.ambient.intensity = mood.ambientPower;
        this.#aimLight(mood);
        blockUniforms.uLamps.value = mood.lamps;

        this.sky.update(mood, { camera, time, pixelRatio: this.pixelRatio });
        this.screens.update(screens);
        this.lake.update(camera, time);
        this.clouds.update(mood, time);
        this.beacon.update(mood.beacon, camera, time);
        this.lightning.update(mood.storm, camera, time);
        this.cableCar.update(ride, time, mood.lamps);
        this.smoke.update(time);
        const pixels = this.#height * this.pixelRatio;
        this.glow.update(camera, mood.lamps, pixels);
        this.snowfall.update(camera, time, mood.snow, pixels);
        this.debris.update(Math.min(dt, MAX_DEBRIS_STEP));
        this.renderer.render(this.scene, camera);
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
