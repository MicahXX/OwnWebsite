import { CircleGeometry, Color, Reflector, ShaderMaterial, Vector3 } from "../../vendor/three.bundle.js?v=18";
import { LAKE, WATER_LEVEL } from "../world/layout.js?v=18";

/** Lake surface with a live mirror image, broken up by small waves. */
export class Lake {
    /** @param {{resolution: number, interval: number}} options width of the mirror image in pixels,
     *   `interval` redraws the mirror image only every so many frames */
    constructor({ resolution, interval }) {
        const geometry = new CircleGeometry(1, 56).scale(LAKE.rx * 1.14, LAKE.rz * 1.14, 1);
        this.object = new Reflector(geometry, {
            textureWidth: resolution,
            textureHeight: resolution,
            clipBias: 0.002,
            shader: {
                name: "LakeShader",
                uniforms: {
                    color: { value: null },
                    tDiffuse: { value: null },
                    textureMatrix: { value: null },
                    uTime: { value: 0 },
                    uDeep: { value: new Color("#141a1d") },
                    uFogColor: { value: new Color() },
                    uCamera: { value: new Vector3() },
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
                    uniform sampler2D tDiffuse;
                    uniform float uTime;
                    uniform vec3 uDeep, uCamera;
                    varying vec4 vMirror;
                    varying vec3 vWorld;
                    void main() {
                        // Waves snap to a quarter-block grid to match the rest of the world.
                        vec2 cell = floor(vWorld.xz * 4.0) / 4.0;
                        float wave = sin(cell.y * 1.7 + uTime * 1.1 + sin(cell.x * 0.35 + uTime * 0.4) * 1.6)
                                   + 0.6 * sin(cell.y * 3.9 - uTime * 1.6 + cell.x * 0.7);
                        vec2 uv = vMirror.xy / vMirror.w + vec2(wave * 0.0016, wave * 0.0034);
                        vec3 mirror = texture2D(tDiffuse, uv).rgb;
                        float facing = normalize(uCamera - vWorld).y;
                        float reflectivity = mix(0.92, 0.3, clamp(facing * 1.4, 0.0, 1.0));
                        vec3 color = mix(uDeep * (0.35 + mirror), mirror, reflectivity);
                        color += mirror * smoothstep(1.35, 1.6, wave) * 0.28;
                        gl_FragColor = vec4(color, 1.0);
                        #include <colorspace_fragment>
                    }`,
            },
        });
        // Image and projection are skipped together, so an older image still lies in the right place.
        const drawMirror = this.object.onBeforeRender.bind(this.object);
        let frame = 0;
        this.object.onBeforeRender = (...args) => { if (frame++ % interval === 0) drawMirror(...args); };
        this.object.rotation.x = -Math.PI / 2;
        this.object.position.set(LAKE.x, WATER_LEVEL, LAKE.z);
    }

    update(camera, time) {
        const { uniforms } = /** @type {ShaderMaterial} */ (this.object.material);
        uniforms.uTime.value = time;
        uniforms.uCamera.value.copy(camera.position);
    }
}
