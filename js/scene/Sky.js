import {
    BackSide, BufferAttribute, BufferGeometry, Color, Group, Mesh, Points, ShaderMaterial, SphereGeometry, Vector3, AdditiveBlending,
} from "../../vendor/three.bundle.js?v=18";
import { hash2 } from "../world/noise.js?v=18";

const RADIUS = 900;
const STAR_COUNT = 900;

/** Gradient dome with a soft glow and square stars. Always centred on the camera. */
export class Sky {
    #dome;
    #stars;

    constructor() {
        this.object = new Group();
        this.#dome = new Mesh(new SphereGeometry(RADIUS, 32, 20), new ShaderMaterial({
            side: BackSide,
            depthWrite: false,
            uniforms: {
                uTop: { value: new Color() },
                uHorizon: { value: new Color() },
                uGlow: { value: new Color() },
                uGlowDirection: { value: new Vector3(0, 0, 1) },
            },
            vertexShader: /* glsl */`
                varying vec3 vDirection;
                void main() {
                    vDirection = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: /* glsl */`
                uniform vec3 uTop, uHorizon, uGlow, uGlowDirection;
                varying vec3 vDirection;
                void main() {
                    vec3 direction = normalize(vDirection);
                    float height = max(direction.y, 0.0);
                    vec3 color = mix(uHorizon, uTop, 1.0 - pow(1.0 - height, 4.6));
                    float facing = max(dot(direction, uGlowDirection), 0.0);
                    color += uGlow * (pow(facing, 6.0) * 0.5 + pow(facing, 60.0) * 0.6);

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
            sizes[i] = 1.4 + Math.pow(hash2(i, 3), 5) * 4;
        }
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new BufferAttribute(positions, 3));
        geometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
        return new Points(geometry, new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 }, uPixelRatio: { value: 1 } },
            vertexShader: /* glsl */`
                attribute float aSize;
                uniform float uTime, uPixelRatio;
                varying float vTwinkle;
                void main() {
                    vTwinkle = 0.65 + 0.35 * sin(uTime * (0.6 + aSize * 0.3) + position.x);
                    gl_PointSize = aSize * uPixelRatio;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: /* glsl */`
                uniform float uOpacity;
                varying float vTwinkle;
                void main() { gl_FragColor = vec4(vec3(0.8, 0.82, 0.84), uOpacity * vTwinkle); }`,
        }));
    }

    /**
     * @param {import("./moods.js").Mood} mood
     * @param {{camera: object, time: number, pixelRatio: number}} frame
     */
    update(mood, { camera, time, pixelRatio }) {
        this.object.position.copy(camera.position);
        const dome = this.#dome.material.uniforms;
        dome.uTop.value.copy(mood.top);
        dome.uHorizon.value.copy(mood.horizon);
        dome.uGlow.value.copy(mood.glow);
        dome.uGlowDirection.value.copy(mood.glowAt).normalize();
        const stars = this.#stars.material.uniforms;
        stars.uOpacity.value = mood.stars;
        stars.uTime.value = time;
        stars.uPixelRatio.value = pixelRatio;
    }
}
