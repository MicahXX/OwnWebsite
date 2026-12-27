import {
    AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, HalfFloatType, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry, Points, Scene,
    ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderTarget,
} from "../../vendor/three.bundle.js?v=21";

const BEHIND = "img/veyrholt.webp";
/** Seconds after the blow: the cracks jump on, the glass gives way, the dark comes, everything is over. */
const SPREAD = 0.36, BREAK = 0.66, DARK = 2.35;
export const SHATTER_SECONDS = 2.95;
const FOV = 40;
const EMBERS = 420;
const SECTORS = 23;
/** Outer edges of the rings of glass around the blow, in half window heights. */
const RINGS = [0.05, 0.12, 0.21, 0.33, 0.48, 0.67, 0.92, 1.25, 1.7, 2.3, 3.2, 4.8];

const TIMES = /* glsl */`
    uniform float uTime;
    const float SPREAD = ${SPREAD.toFixed(2)}, BREAK = ${BREAK.toFixed(2)};`;

const GLASS_VERTEX = /* glsl */`
    attribute vec3 aCentre;
    attribute vec4 aSeed;
    attribute float aEdge, aSide, aDeep;
    uniform vec2 uHit;
    uniform float uAspect;
    varying vec2 vRest;
    varying vec3 vNormal2, vSeen;
    varying float vEdge, vCracked, vSide, vFree, vSeed, vDeep;
    ${TIMES}

    vec3 spin(vec3 p, vec3 axis, float angle) {
        return p * cos(angle) + cross(axis, p) * sin(angle) + axis * dot(axis, p) * (1.0 - cos(angle));
    }

    void main() {
        vec2 out2 = aCentre.xy - uHit;
        float far = length(out2);
        // The cracks run out in two jumps.
        float front = 0.62 * smoothstep(0.0, 0.05, uTime) + 0.10 * uTime + 6.0 * smoothstep(SPREAD, SPREAD + 0.09, uTime);
        vCracked = smoothstep(0.0, 0.10, front - far - aSeed.x * 0.22);

        // A burst, a held breath, and then they fall.
        float t = max(0.0, uTime - BREAK - far * 0.055 - aSeed.y * 0.05);
        float way = 0.17 * (1.0 - exp(-t * 15.0)) + t * 0.42 + 1.5 * pow(max(0.0, t - 0.42), 2.0);
        vFree = smoothstep(0.0, 0.03, t);
        vec3 axis = normalize(vec3(aSeed.w - 0.5 + out2.y * 0.8, aSeed.x - 0.5 - out2.x * 0.8, (aSeed.y - 0.5) * 0.9) + 0.001);
        float angle = way * (2.6 + aSeed.z * 7.0) * (aSeed.w > 0.5 ? 1.0 : -1.0);
        // While it still holds, every piece already sits a little crooked.
        float loose = vCracked * (0.010 + 0.030 * smoothstep(SPREAD, SPREAD + 0.05, uTime)) * (0.4 + aSeed.z);

        vec3 local = spin(position - aCentre, axis, angle + loose);
        vec3 centre = aCentre;
        float near = 1.0 / (0.55 + far);
        centre.xy += normalize(out2 + 0.0001) * way * (0.45 + aSeed.x * 0.9) * (0.5 + near * 0.5);
        centre.z += way * (0.8 + 2.6 * aSeed.y * near + near * 0.8) - vCracked * 0.006 * aSeed.z;
        centre.y -= 2.6 * t * t * smoothstep(0.1, 0.9, t);

        vNormal2 = spin(vec3(0.0, 0.0, 1.0), axis, angle + loose * 5.0);
        vRest = position.xy;
        vEdge = aEdge;
        vSide = aSide;
        vSeed = aSeed.z;
        vDeep = aDeep;
        vec4 seen = modelViewMatrix * vec4(centre + local, 1.0);
        vSeen = seen.xyz;
        gl_Position = projectionMatrix * seen;
    }`;

const GLASS_FRAGMENT = /* glsl */`
    uniform sampler2D uPicture;
    uniform vec2 uHit;
    uniform float uAspect;
    varying vec2 vRest;
    varying vec3 vNormal2, vSeen;
    varying float vEdge, vCracked, vSide, vFree, vSeed, vDeep;
    ${TIMES}

    void main() {
        vec3 normal = normalize(vNormal2);
        vec2 uv = vec2(vRest.x / uAspect, vRest.y) * 0.5 + 0.5;
        // Pieces from beyond the window's edge mirror what is inside it.
        uv = 1.0 - abs(1.0 - mod(uv, 2.0));
        // Broken glass shows everything a little beside itself, and each colour a little differently.
        vec2 bent = normal.xy * 0.022 * vCracked + (vSeed - 0.5) * 0.007 * vCracked;
        vec3 color = vec3(texture2D(uPicture, uv + bent * 1.18).r, texture2D(uPicture, uv + bent).g, texture2D(uPicture, uv + bent * 0.82).b);

        float far = length(vRest - uHit);
        // The long cracks go deep, the short ones across are hardly more than scratches.
        float deep = mix(vDeep, 1.0, vFree);
        float width = 0.0011 + (0.0010 + 0.0026 * exp(-far * 2.2)) * deep;
        float line = vCracked * deep * (1.0 - smoothstep(width * 0.35, width, vEdge));
        float soft = vCracked * deep * deep * exp(-vEdge * 110.0);
        // What waits behind the glass already glows through the cracks.
        float heat = exp(-far * 2.4) + 0.30 * pow(smoothstep(SPREAD, BREAK, uTime), 3.0);
        vec3 ember = vec3(1.0, 0.24, 0.045);
        color += line * mix(vec3(0.42, 0.52, 0.60), ember * 2.6 + vec3(0.6, 0.25, 0.05), clamp(heat, 0.0, 1.0)) + soft * ember * heat * 0.6;

        vec3 eye = normalize(-vSeen);
        float glint = pow(max(0.0, dot(reflect(-eye, normal), normalize(vec3(0.35, 0.75, 0.55)))), 22.0);
        float rim = pow(1.0 - abs(dot(eye, normal)), 3.0);
        color = mix(color, color * (0.42 + 0.58 * abs(normal.z)), vFree) + vFree * (glint * vec3(1.5, 1.35, 1.15) + rim * ember * 0.55);
        color = mix(color, mix(vec3(0.20, 0.34, 0.36), ember * 1.7, 0.5 + 0.5 * normal.x), vSide);

        // The cut itself, from his shoulder down across the window.
        vec2 along = normalize(vec2(-0.78, 1.0));
        vec2 at = vRest - uHit;
        float beside = abs(at.x * along.y - at.y * along.x), reach = abs(dot(at, along));
        float cut = exp(-beside * (70.0 + 260.0 * uTime)) * smoothstep(1.5, 0.1, reach) * exp(-uTime * 5.5);
        color += cut * vec3(3.4, 1.9, 0.9) + exp(-uTime * 17.0) * vec3(0.75, 0.52, 0.34) * exp(-far * 0.7);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
    }`;

const BEHIND_VERTEX = /* glsl */`
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
    }`;

const BEHIND_FRAGMENT = /* glsl */`
    uniform sampler2D uLand;
    uniform vec2 uHit, uShake;
    uniform float uAspect, uLoaded;
    varying vec2 vUv;
    ${TIMES}

    void main() {
        float t = max(0.0, uTime - BREAK);
        // The last spark of the picture; everything flies into it at the end.
        const vec2 SPARK = vec2(0.622, 0.447);
        float zoom = mix(1.42, 1.06, 1.0 - exp(-t * 2.4)) + 5.0 * pow(smoothstep(0.75, 2.3, t), 3.0);
        vec2 uv = vUv + uShake;
        float wide = uAspect / (16.0 / 9.0);
        vec2 cover = wide > 1.0 ? vec2(1.0, 1.0 / wide) : vec2(wide, 1.0);
        vec2 at = (uv - 0.5) * cover + 0.5;
        at = mix(vec2(0.5), SPARK, smoothstep(0.3, 1.9, t)) + (at - mix(vec2(0.5), SPARK, smoothstep(0.3, 1.9, t))) / zoom;
        vec3 land = texture2D(uLand, at).rgb * uLoaded;
        vec2 fromHit = (uv * 2.0 - 1.0) * vec2(uAspect, 1.0) - uHit;
        vec3 ember = vec3(1.0, 0.24, 0.045) * (exp(-length(fromHit) * 1.9) * 1.7 * exp(-t * 2.6) + 0.02);
        vec2 toSpark = (at - SPARK) * vec2(16.0 / 9.0, 1.0);
        ember += vec3(1.0, 0.42, 0.12) * exp(-length(toSpark) * 9.0) * (0.12 + 0.9 * smoothstep(0.7, 1.9, t));
        vec3 color = land * (0.35 + 0.65 * smoothstep(0.0, 0.7, t)) + ember;
        color *= 1.0 - smoothstep(${DARK.toFixed(2)}, ${(DARK + 0.5).toFixed(2)}, uTime);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
    }`;

const EMBER_VERTEX = /* glsl */`
    attribute vec4 aSeed;
    uniform vec2 uHit;
    uniform float uPixels;
    varying float vGlow;
    ${TIMES}
    void main() {
        // Some fly off with the blow, the rest when the glass breaks.
        float t = uTime - (aSeed.w < 0.3 ? 0.0 : BREAK);
        float drag = (1.0 - exp(-max(t, 0.0) * 3.0)) / 3.0;
        vec3 at = vec3(uHit, 0.02) + position * (2.0 + 7.0 * aSeed.x) * drag;
        at.y += (0.12 - aSeed.y * 0.55) * t * t;
        at.xy += 0.035 * vec2(sin(t * 6.0 + aSeed.x * 40.0), cos(t * 5.0 + aSeed.y * 40.0)) * t;
        float life = 0.7 + aSeed.z * 1.6;
        vGlow = step(0.0, t) * pow(clamp(1.0 - t / life, 0.0, 1.0), 1.4) * (0.7 + 0.3 * sin(t * 40.0 * aSeed.x));
        vec4 seen = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = uPixels * (0.004 + 0.011 * aSeed.y * aSeed.y) * 2.75 / max(0.25, -seen.z);
    }`;

const EMBER_FRAGMENT = /* glsl */`
    varying float vGlow;
    void main() {
        float far = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(mix(vec3(1.0, 0.30, 0.06), vec3(1.0, 0.86, 0.6), smoothstep(0.5, 0.0, far)) * vGlow * smoothstep(1.0, 0.1, far) * 1.6, 1.0);
        #include <colorspace_fragment>
    }`;

/** The window as a pane of glass: it cracks where the sword has hit it, falls apart, and the land of the game lies behind it. */
export class Shatter {
    #renderer;
    #scene = new Scene();
    #camera = new PerspectiveCamera(FOV, 1, 0.02, 20);
    #glass;
    #embers;
    #time = 0;
    #uniforms = {
        uPicture: { value: null }, uLand: { value: null }, uLoaded: { value: 0 }, uTime: { value: 0 }, uHit: { value: new Vector2() }, uShake: { value: new Vector2() },
        uAspect: { value: 1 }, uPixels: { value: 1 },
    };

    /** @param {import("../../vendor/three.bundle.js").WebGLRenderer} renderer */
    constructor(renderer) {
        this.#renderer = renderer;
        /** The last picture of the valley; it is what the glass shows. */
        this.picture = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
        this.#uniforms.uPicture.value = this.picture.texture;
        new TextureLoader().load(BEHIND, texture => {
            texture.colorSpace = SRGBColorSpace;
            this.#uniforms.uLand.value = texture;
            this.#uniforms.uLoaded.value = 1;
        });
        const material = (vertexShader, fragmentShader, options) => new ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.#uniforms, ...options });
        const behind = new Mesh(new PlaneGeometry(2, 2), material(BEHIND_VERTEX, BEHIND_FRAGMENT, { depthTest: false, depthWrite: false }));
        this.#glass = new Mesh(new BufferGeometry(), material(GLASS_VERTEX, GLASS_FRAGMENT, { side: DoubleSide }));
        this.#embers = new Points(Shatter.#sparks(), material(EMBER_VERTEX, EMBER_FRAGMENT, { transparent: true, blending: AdditiveBlending, depthWrite: false }));
        [behind, this.#glass, this.#embers].forEach((part, order) => {
            part.frustumCulled = false;
            part.renderOrder = order;
            this.#scene.add(part);
        });
    }

    /** Everything is over and the game can take its place. */
    get over() { return this.#time >= SHATTER_SECONDS; }

    /** Matches the picture to the canvas before the valley is drawn into it. */
    prepare() {
        const { x, y } = this.#renderer.getDrawingBufferSize(new Vector2());
        this.picture.setSize(x, y);
    }

    /** @param {{x: number, y: number}} hit where the sword meets the glass, -1 to 1 in both directions, y up */
    begin(hit) {
        const { width, height } = this.picture;
        const { uAspect, uHit, uPixels } = this.#uniforms;
        uAspect.value = width / height;
        uPixels.value = height;
        uHit.value.set(hit.x * uAspect.value, hit.y);
        this.#camera.aspect = uAspect.value;
        this.#camera.updateProjectionMatrix();
        this.#glass.geometry.dispose();
        this.#glass.geometry = Shatter.#pane(uHit.value, uAspect.value);
        this.#time = 0;
    }

    /** @param {number} dt seconds */
    render(dt) {
        this.#time += dt;
        const time = this.#uniforms.uTime.value = this.#time;
        // Three blows: the sword, the cracks that jump on, the pane that breaks.
        const blow = (at, power, fade) => time < at ? 0 : power * Math.exp((at - time) * fade);
        const force = blow(0, 0.075, 8) + blow(SPREAD, 0.05, 11) + blow(BREAK, 0.085, 4.5);
        const shake = (speed, phase) => force * (Math.sin(time * speed + phase) + 0.5 * Math.sin(time * speed * 2.3 + phase * 2));
        const { x, y } = this.#uniforms.uShake.value.set(shake(71, 0.6), shake(83, 2.1));
        // The pane rests exactly in front of the window; the blow pushes it closer, so its edges stay outside.
        const rest = 1 / Math.tan(MathUtils.degToRad(FOV / 2));
        this.#camera.position.set(x, y, rest - Math.min(0.2, force * 1.7));
        this.#camera.rotation.z = shake(47, 1.2) * 0.28;
        this.#renderer.setRenderTarget(null);
        this.#renderer.render(this.#scene, this.#camera);
    }

    static #random(seed) {
        let state = seed;
        return () => (state = (state * 16807) % 2147483647) / 2147483647;
    }

    /** Cuts the window into pieces the way glass breaks around a blow: long cracks outward, short ones across. */
    static #pane(hit, aspect) {
        const random = Shatter.#random(4711);
        const angles = Array.from({ length: SECTORS }, (_, i) => (i + (random() - 0.5) * 0.62) / SECTORS * Math.PI * 2);
        const points = RINGS.map((ring, r) => angles.map(angle => {
            const far = ring * (0.80 + random() * 0.42);
            const turn = angle + (random() - 0.5) * 0.12 * (r % 3);
            return [hit.x + Math.cos(turn) * far, hit.y + Math.sin(turn) * far];
        }));
        const pieces = [];
        for (let i = 0; i < SECTORS; i++) {
            const next = (i + 1) % SECTORS;
            pieces.push([[hit.x, hit.y], points[0][i], points[0][next]]);
            for (let r = 1; r < RINGS.length; r++) {
                const [a, b, c, d] = [points[r - 1][i], points[r][i], points[r][next], points[r - 1][next]];
                const split = random();
                if (split < 0.34) pieces.push([a, b, c], [a, c, d]);
                else if (split < 0.68) pieces.push([a, b, d], [b, c, d]);
                else pieces.push([a, b, c, d]);
            }
        }

        const data = { position: [], aCentre: [], aSeed: [], aEdge: [], aSide: [], aDeep: [] };
        for (const corners of pieces) {
            if (corners.every(([x]) => x > aspect + 0.3) || corners.every(([x]) => x < -aspect - 0.3) || corners.every(([, y]) => Math.abs(y) > 1.3 && y * corners[0][1] > 0)) continue;
            const centre = [0, 1].map(axis => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length);
            const seed = [random(), random(), random(), random()];
            const thick = 0.012;
            const put = ([x, y], z, edge, side, deep = 1) => {
                data.position.push(x, y, z);
                data.aCentre.push(...centre, 0);
                data.aSeed.push(...seed);
                data.aEdge.push(edge);
                data.aSide.push(side);
                data.aDeep.push(deep);
            };
            corners.forEach((from, i) => {
                const to = corners[(i + 1) % corners.length];
                const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
                const depth = Math.abs((to[0] - from[0]) * (from[1] - centre[1]) - (from[0] - centre[0]) * (to[1] - from[1])) / length;
                const outward = Math.abs((to[0] - from[0]) * (centre[0] - hit.x) + (to[1] - from[1]) * (centre[1] - hit.y)) / length / (Math.hypot(centre[0] - hit.x, centre[1] - hit.y) || 1);
                const deep = outward > 0.9 ? 0.45 + 0.55 * random() : 0.04 + 0.34 * random() ** 2;
                put(centre, 0, depth, 0, deep); put(from, 0, 0, 0, deep); put(to, 0, 0, 0, deep);
                put(from, 0, 0, 1); put(from, -thick, 0, 1); put(to, -thick, 0, 1);
                put(from, 0, 0, 1); put(to, -thick, 0, 1); put(to, 0, 0, 1);
            });
        }
        const geometry = new BufferGeometry();
        for (const [name, values] of Object.entries(data)) geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), { aSeed: 4, aEdge: 1, aSide: 1, aDeep: 1 }[name] ?? 3));
        return geometry;
    }

    static #sparks() {
        const random = Shatter.#random(1907);
        const ways = new Float32Array(EMBERS * 3), seeds = new Float32Array(EMBERS * 4).map(random);
        for (let i = 0; i < EMBERS; i++) {
            const angle = random() * Math.PI * 2;
            const flat = Math.sqrt(random());
            ways.set([Math.cos(angle) * flat, Math.sin(angle) * flat, random() * 0.9 - 0.1], i * 3);
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new BufferAttribute(ways, 3));
        geometry.setAttribute("aSeed", new BufferAttribute(seeds, 4));
        return geometry;
    }
}
