import {
    AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Group, Mesh, Points, ShaderMaterial, SphereGeometry,
} from "../../vendor/three.bundle.js?v=19";
import { hash2 } from "../world/noise.js?v=19";
import { AIR, airUniforms } from "./air.js?v=19";

const RADIUS = 900;
const STAR_COUNT = 1400;
/** Half the width of moon and sun on the sky dome. */
const MOON_SIZE = 0.05;
const SUN_SIZE = 0.05;

/** The sky: haze at the horizon, slow clouds, square stars, a moon and a sun made of blocks. */
export class Sky {
    #dome;
    #stars;

    constructor() {
        this.object = new Group();
        this.#dome = new Mesh(new SphereGeometry(RADIUS, 32, 20), new ShaderMaterial({
            side: BackSide,
            depthWrite: false,
            uniforms: { ...airUniforms, uClouds: { value: 0 }, uSun: { value: 0 } },
            vertexShader: /* glsl */`
                varying vec3 vDirection;
                void main() {
                    vDirection = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: /* glsl */`
                ${AIR}
                uniform float uClouds, uSun;
                varying vec3 vDirection;

                float clouds(vec2 p) {
                    float sum = 0.0, weight = 0.5;
                    for (int i = 0; i < 3; i++) {
                        sum += noise(p) * weight;
                        p = p * 2.07 + 3.1;
                        weight *= 0.5;
                    }
                    return sum / 0.875;
                }

                /** Position on the sky seen from a light in it, measured in that light's own size. */
                vec2 around(vec3 direction, vec3 light, float size) {
                    vec3 right = normalize(cross(light, vec3(0, 1, 0)));
                    return vec2(dot(direction, right), dot(direction, cross(right, light))) / size;
                }

                void main() {
                    vec3 direction = normalize(vDirection);
                    float height = max(direction.y, 0.0);
                    vec3 color = mix(hazeColor(direction), uTop, 1.0 - pow(1.0 - height, 3.4));

                    vec2 ceiling = direction.xz / (height + 0.2) * 1.5;
                    float cover = clouds(ceiling + vec2(uTime * 0.012, uTime * 0.005) + noise(ceiling * 0.6) * 1.2);
                    float veil = smoothstep(0.44, 0.72, cover) * uClouds * smoothstep(0.0, 0.12, height);

                    // Moon: a crescent of blocks, combed streamers and a wide halo in the thin clouds.
                    float toMoon = max(dot(direction, uMoonDirection), 0.0);
                    if (toMoon > 0.3) {
                        vec2 at = around(direction, uMoonDirection, ${MOON_SIZE.toFixed(3)});
                        float away = length(at);
                        vec2 ray = at / max(away, 0.001);
                        vec2 cell = (floor(at * 8.0) + 0.5) / 8.0;
                        float disc = step(length(cell), 1.0);
                        float lit = disc * step(0.92, length(cell - vec2(0.42, 0.3)));
                        float past = max(away - 1.0, 0.0);
                        float comb = noise(ray * 3.1 + 7.0 + uTime * 0.02) * 0.6 + noise(ray * 8.3 - uTime * 0.03) * 0.4;
                        float corona = exp(-past * 1.5) * 0.34 + pow(comb, 3.0) * exp(-past * 0.42) * 0.75 + exp(-away * 0.16) * 0.12;
                        color += uMoonLight * corona * (1.0 - disc) * (1.0 - veil * 0.45);
                        color = mix(color, color * 0.42 + uMoonLight * 0.03, disc);
                        color += uMoonLight * lit * (2.6 + hash(cell * 40.0) * 1.4) * (1.0 - veil * 0.2);
                    }

                    // Sun: a round of blocks that has just cleared the mountains.
                    float toGlow = max(dot(direction, uGlowDirection), 0.0);
                    if (uSun > 0.0 && toGlow > 0.3) {
                        vec2 at = around(direction, uGlowDirection, ${SUN_SIZE.toFixed(3)});
                        float disc = step(length((floor(at * 6.0) + 0.5) / 6.0), 1.0);
                        color += vec3(1.0, 0.74, 0.44) * uSun * (disc * 6.0 + exp(-max(length(at) - 1.0, 0.0) * 0.8) * 0.8);
                    }

                    // Clouds are dark in the middle and catch light at their edges.
                    vec3 shine = uMoonLight * pow(toMoon, 10.0) * 0.42 + uGlow * pow(toGlow, 3.0) * 0.9;
                    color = mix(color, mix(uTop, uHorizon, 0.5) + shine * 0.3, veil * 0.7);
                    color += shine * veil * (1.0 - veil) * 2.2;

                    gl_FragColor = vec4(color, 1.0);
                    #include <colorspace_fragment>
                }`,
        }));
        this.#stars = Sky.#createStars();
        this.object.add(this.#dome, this.#stars);
        this.object.traverse(child => { child.frustumCulled = false; });
        this.#dome.renderOrder = -2;
        this.#stars.renderOrder = -1;
    }

    static #createStars() {
        const positions = new Float32Array(STAR_COUNT * 3);
        const sizes = new Float32Array(STAR_COUNT);
        for (let i = 0; i < STAR_COUNT; i++) {
            const angle = hash2(i, 1) * Math.PI * 2;
            const height = 0.04 + hash2(i, 2) * 0.94;
            const flat = Math.sqrt(1 - height * height);
            positions.set([Math.cos(angle) * flat, height, Math.sin(angle) * flat].map(v => v * (RADIUS - 40)), i * 3);
            sizes[i] = 1.4 + Math.pow(hash2(i, 3), 5) * 3.4;
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new BufferAttribute(positions, 3));
        geometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
        return new Points(geometry, new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            uniforms: {
                uOpacity: { value: 0 }, uPixelRatio: { value: 1 },
                uTime: airUniforms.uTime, uMoonDirection: airUniforms.uMoonDirection,
            },
            vertexShader: /* glsl */`
                attribute float aSize;
                uniform float uTime, uPixelRatio;
                uniform vec3 uMoonDirection;
                varying float vLight;
                void main() {
                    vec3 direction = normalize(position);
                    float twinkle = 0.65 + 0.35 * sin(uTime * (0.6 + aSize * 0.3) + position.x);
                    // Stars drown in the haze near the ground and in the light around the moon.
                    vLight = twinkle * smoothstep(0.06, 0.4, direction.y) * (1.0 - smoothstep(0.93, 0.985, dot(direction, uMoonDirection)));
                    gl_PointSize = aSize * uPixelRatio;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: /* glsl */`
                uniform float uOpacity;
                varying float vLight;
                void main() { gl_FragColor = vec4(vec3(0.72, 0.83, 0.95), uOpacity * vLight); }`,
        }));
    }

    /**
     * @param {import("./moods.js").Mood} mood
     * @param {{camera: object, pixelRatio: number}} frame
     */
    update(mood, { camera, pixelRatio }) {
        this.object.position.copy(camera.position);
        const dome = this.#dome.material.uniforms;
        dome.uClouds.value = mood.clouds;
        dome.uSun.value = mood.sun;
        const stars = this.#stars.material.uniforms;
        stars.uOpacity.value = mood.stars;
        stars.uPixelRatio.value = pixelRatio;
    }
}
