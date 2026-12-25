import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from "../../vendor/three.bundle.js?v=18";
import { Block } from "../world/blocks.js?v=18";
import { SIZE } from "../world/layout.js?v=18";

/** Soft halos around lanterns: a cheap stand-in for a full bloom pass. */
export class LampGlow {
    #world;

    constructor(world) {
        this.#world = world;
        this.object = new Points(new BufferGeometry(), new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            uniforms: { uStrength: { value: 0 }, uScale: { value: 1 } },
            vertexShader: /* glsl */`
                uniform float uScale;
                void main() {
                    vec4 view = modelViewMatrix * vec4(position, 1.0);
                    // Pull the halo towards the camera so its own block does not cut it in half.
                    view.xyz *= 1.0 - 1.4 / max(2.0, length(view.xyz));
                    gl_PointSize = 9.0 * uScale / max(1.0, -view.z);
                    gl_Position = projectionMatrix * view;
                }`,
            fragmentShader: /* glsl */`
                uniform float uStrength;
                void main() {
                    float falloff = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
                    gl_FragColor = vec4(vec3(1.0, 0.76, 0.42) * falloff * falloff * uStrength, 1.0);
                }`,
        }));
        this.object.frustumCulled = false;
        this.object.visible = false;
        this.refresh();
    }

    /** Collects lantern positions again after an edit. */
    refresh() {
        const positions = [];
        for (const index of this.#world.emitters) {
            if (this.#world.blocks[index] !== Block.LANTERN) continue;
            const x = index % SIZE.x;
            const z = Math.floor(index / SIZE.x) % SIZE.z;
            const y = Math.floor(index / (SIZE.x * SIZE.z));
            positions.push(x + 0.5, y + 0.5, z + 0.5);
        }
        this.object.geometry.dispose();
        this.object.geometry = new BufferGeometry();
        this.object.geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    }

    update(camera, strength, viewportHeight) {
        const { uniforms } = this.object.material;
        uniforms.uStrength.value = strength * 0.34;
        uniforms.uScale.value = viewportHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }
}
