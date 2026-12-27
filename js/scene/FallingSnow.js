import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from "../../vendor/three.bundle.js?v=20";
import { hash2 } from "../world/noise.js?v=20";

const BOX = 90;

/** Square snowflakes in a box that travels with the camera and wraps around endlessly. */
export class FallingSnow {
    constructor(count) {
        const seeds = new Float32Array(count * 3);
        for (let i = 0; i < seeds.length; i++) seeds[i] = hash2(i, 5, 3);
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new BufferAttribute(seeds, 3));
        this.object = new Points(geometry, new ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: { uTime: { value: 0 }, uAmount: { value: 0 }, uCenter: { value: new Vector3() }, uScale: { value: 1 } },
            vertexShader: /* glsl */`
                uniform float uTime, uScale, uAmount;
                uniform vec3 uCenter;
                varying float vFade;
                void main() {
                    float box = ${BOX.toFixed(1)};
                    vec3 drift = vec3(sin(uTime * 0.35 + position.y * 40.0) * 2.0 + uTime * 1.1, -uTime * (2.4 + position.x * 2.2), uTime * 0.5);
                    vec3 world = mod(position * box + drift - uCenter, box) - box * 0.5 + uCenter;
                    vec4 view = viewMatrix * vec4(world, 1.0);
                    vFade = smoothstep(box * 0.5, box * 0.2, length(view.xyz)) * smoothstep(7.0, 18.0, -view.z) * step(position.z, uAmount);
                    gl_PointSize = (0.16 + position.y * 0.16) * uScale / max(1.0, -view.z);
                    gl_Position = projectionMatrix * view;
                }`,
            fragmentShader: /* glsl */`
                varying float vFade;
                void main() {
                    if (vFade < 0.02) discard;
                    gl_FragColor = vec4(vec3(0.7, 0.8, 0.9), vFade * 0.5);
                }`,
        }));
        this.object.frustumCulled = false;
    }

    update(camera, time, amount, viewportHeight) {
        const { uniforms } = this.object.material;
        uniforms.uTime.value = time;
        uniforms.uAmount.value = amount;
        uniforms.uCenter.value.copy(camera.position);
        uniforms.uScale.value = viewportHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
        this.object.visible = amount > 0.01;
    }
}
