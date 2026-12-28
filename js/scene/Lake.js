import { CircleGeometry, Color, Reflector, ShaderMaterial } from "../../vendor/three.bundle.js?v=23";
import { LAKE, WATER_LEVEL } from "../world/layout.js?v=23";
import { AIR, airUniforms } from "./air.js?v=23";

/** Lake surface with a live mirror image, broken up by small waves and glints of moonlight. */
export class Lake {
    /** @param {{resolution: number, interval: number}} options width of the mirror image in pixels,
     *   `interval` redraws the mirror image only every so many frames */
    constructor({ resolution, interval }) {
        const geometry = new CircleGeometry(1, 56).scale(LAKE.rx * 1.14, LAKE.rz * 1.14, 1);
        this.object = new Reflector(geometry, {
            textureWidth: resolution,
            textureHeight: resolution,
            clipBias: 0.002,
            // The waves blur the mirror image anyway, so smooth edges in it would be wasted work.
            multisample: 0,
            shader: {
                name: "LakeShader",
                uniforms: {
                    color: { value: null },
                    tDiffuse: { value: null },
                    textureMatrix: { value: null },
                    uDeep: { value: new Color("#10202b") },
                },
                vertexShader: /* glsl */`
                    uniform mat4 textureMatrix;
                    varying vec4 vMirror;
                    varying vec3 vWorld;
                    void main() {
                        vMirror = textureMatrix * vec4(position, 1.0);
                        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }`,
                fragmentShader: /* glsl */`
                    ${AIR}
                    uniform sampler2D tDiffuse;
                    uniform vec3 uDeep;
                    varying vec4 vMirror;
                    varying vec3 vWorld;

                    vec3 mirrorAt(vec2 offset) { return min(texture2D(tDiffuse, vMirror.xy / vMirror.w + offset).rgb, vec3(3.0)); }

                    void main() {
                        // Waves snap to a quarter-block grid to match the rest of the world.
                        vec2 cell = floor(vWorld.xz * 4.0) / 4.0;
                        float wave = sin(cell.y * 1.7 + uTime * 1.1 + sin(cell.x * 0.35 + uTime * 0.4) * 1.6)
                                   + 0.6 * sin(cell.y * 3.9 - uTime * 1.6 + cell.x * 0.7);
                        vec2 shift = vec2(wave * 0.0014, wave * 0.0036);
                        // Water smears reflections downwards, so lights become long streaks.
                        vec3 mirror = mirrorAt(shift) * 0.46 + mirrorAt(shift + vec2(0.0, 0.012)) * 0.24
                                    + mirrorAt(shift + vec2(0.0, 0.028)) * 0.18 + mirrorAt(shift + vec2(0.0, 0.05)) * 0.12;

                        vec3 view = normalize(cameraPosition - vWorld);
                        float reflectivity = mix(0.95, 0.35, clamp(view.y * 1.4, 0.0, 1.0));
                        vec3 color = mix(uDeep * (0.3 + mirror), mirror, reflectivity);
                        color += mirror * smoothstep(1.35, 1.6, wave) * 0.3;

                        // Single wave tops flash where they face the moon.
                        vec3 normal = normalize(vec3((hash(cell + floor(uTime * 1.5)) - 0.5) * 0.34, 1.0, wave * 0.1));
                        float glint = pow(max(dot(reflect(-view, normal), uMoonDirection), 0.0), 220.0);
                        color += uMoonLight * glint * step(0.8, hash(cell * 7.3 + floor(uTime * 2.0))) * 1.3;

                        gl_FragColor = vec4(throughAir(color, vWorld, cameraPosition), 1.0);
                        #include <colorspace_fragment>
                    }`,
            },
        });
        // The mirror copies its settings, so the shared ones are attached afterwards.
        Object.assign(/** @type {ShaderMaterial} */ (this.object.material).uniforms, airUniforms);
        // Image and projection are skipped together, so an older image still lies in the right place.
        const drawMirror = this.object.onBeforeRender.bind(this.object);
        let frame = 0;
        this.object.onBeforeRender = (...args) => { if (frame++ % interval === 0) drawMirror(...args); };
        this.object.rotation.x = -Math.PI / 2;
        this.object.position.set(LAKE.x, WATER_LEVEL, LAKE.z);
    }
}
