import { AdditiveBlending, BoxGeometry, Group, Mesh, PlaneGeometry, PointLight, ShaderMaterial } from "../../vendor/three.bundle.js?v=18";
import { CROSS, SUMMIT } from "../world/layout.js?v=18";

const BEAM_HEIGHT = 190;
const HALO_SIZE = 46;

/** Light of the summit cross: a beam into the sky, a halo, and a glow on the snow around it. */
export class SummitLight {
    #light = new PointLight("#93dce8", 0, 90, 1.3);
    #beams;
    #halo;

    constructor(terrain) {
        this.object = new Group();
        const x = SUMMIT.x + 0.5;
        const z = SUMMIT.z + 0.5;
        const armY = terrain.sites.summit + CROSS.arm + 0.5;
        const topY = terrain.sites.summit + CROSS.height;

        this.#beams = [[0.7, 0.75], [2.4, 0.16]].map(([width, strength]) => {
            const beam = new Mesh(new BoxGeometry(width, BEAM_HEIGHT, width), SummitLight.#createMaterial(/* glsl */`
                float along = 1.0 - vUv.y;
                float pulse = 0.88 + 0.12 * sin(vUv.y * 26.0 - uTime * 2.2);
                float alpha = along * along * pulse * ${strength.toFixed(2)};
            `));
            beam.position.set(x, topY + BEAM_HEIGHT / 2, z);
            return beam;
        });
        this.#halo = new Mesh(new PlaneGeometry(HALO_SIZE, HALO_SIZE), SummitLight.#createMaterial(/* glsl */`
            float falloff = max(0.0, 1.0 - length(vUv - 0.5) * 2.0);
            float alpha = falloff * falloff * falloff * 0.62;
        `));
        this.#halo.position.set(x, armY, z);
        this.#light.position.set(x, armY - 2, z + 3);
        this.object.add(...this.#beams, this.#halo, this.#light);
        this.object.visible = false;
    }

    static #createMaterial(alphaCode) {
        return new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            uniforms: { uStrength: { value: 0 }, uTime: { value: 0 } },
            vertexShader: /* glsl */`
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: /* glsl */`
                uniform float uStrength, uTime;
                varying vec2 vUv;
                void main() {
                    ${alphaCode}
                    gl_FragColor = vec4(vec3(0.42, 0.86, 0.95) * alpha * uStrength, 1.0);
                }`,
        });
    }

    /** @param {number} strength 0 to 1 */
    update(strength, camera, time) {
        this.#light.intensity = strength * 85;
        this.#halo.quaternion.copy(camera.quaternion);
        for (const { material } of [...this.#beams, this.#halo]) {
            material.uniforms.uStrength.value = strength;
            material.uniforms.uTime.value = time;
        }
    }
}
