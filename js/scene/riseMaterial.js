import { MeshDepthMaterial, MeshLambertMaterial } from "../../vendor/three.bundle.js?v=23";
import { injectAir } from "./air.js?v=23";

/** Uniforms shared by every block material, so one assignment updates them all. */
export const blockUniforms = {
    /** Seconds since the valley started to rise; a large value means fully built. */
    uRise: { value: 0 },
    /** Strength of lamp light and window glow. */
    uLamps: { value: 1 },
};

/** Total length of the opening animation in seconds. */
export const RISE_DURATION = 4.4;

const RISE_HEADER = /* glsl */`
    attribute vec3 aLight;
    attribute vec2 aCell;
    uniform float uRise;
    varying vec2 vLamp;
`;

/**
 * Columns spring up in a wave that spreads out from the lake; the blocks of the
 * name then fall into place from left to right.
 */
const RISE_BODY = /* glsl */`
    // The name glows a little, so it stays paper white at night.
    vLamp = vec2(aLight.x, aLight.y + aLight.z * 0.42);
    if (uRise < ${RISE_DURATION.toFixed(1)}) {
        vec2 column = aCell + modelMatrix[3].xz;
        float scatter = fract(sin(dot(column, vec2(12.9898, 78.233))) * 43758.5453);
        if (aLight.z > 0.5) {
            float t = clamp((uRise - 1.9 - (column.x - 55.0) / 97.0 * 0.9 - position.y * 0.014 - scatter * 0.12) / 0.6, 0.0, 1.0);
            transformed.y += (1.0 - t * t) * 170.0;
        } else {
            float wait = min(distance(column, vec2(104.0, 131.0)) / 85.0, 2.4);
            float t = clamp((uRise - wait - scatter * 0.25) / 0.9, 0.0, 1.0);
            float back = 1.0 + 2.2 * pow(t - 1.0, 3.0) + 1.2 * pow(t - 1.0, 2.0);
            transformed.y -= (1.0 - back) * (position.y + 14.0);
        }
    }
`;

function injectRise(shader) {
    Object.assign(shader.uniforms, blockUniforms);
    shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${RISE_HEADER}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${RISE_BODY}`);
}

/** Lit material for voxel geometry: vertex colours, warm baked lamp light and the light the visitor carries. */
export function createBlockMaterial() {
    const material = new MeshLambertMaterial({ vertexColors: true });
    material.onBeforeCompile = shader => {
        injectRise(shader);
        injectAir(shader);
        shader.fragmentShader = shader.fragmentShader
            .replace("#include <common>", "#include <common>\nvarying vec2 vLamp;\nuniform float uLamps;\nuniform vec4 uSpark;")
            .replace("#include <emissivemap_fragment>", /* glsl */`
                // Soft limit: snow next to several lanterns must not burn out to white.
                // Light sources skip this, otherwise their own light bleaches them.
                float lamp = (1.0 - step(0.9, vLamp.y)) * vLamp.x * vLamp.x / (1.0 + vLamp.x * vLamp.x * 1.4);
                totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.58, 0.24) * lamp * 3.4 * uLamps;
                // Lamps are far brighter than paper; the finishing pass turns that into glow.
                totalEmissiveRadiance += diffuseColor.rgb * vLamp.y * (0.25 + 0.6 * uLamps) * (vLamp.y > 0.9 ? 5.0 : 1.0);
                vec3 toSpark = uSpark.xyz - (floor(vAirWorld * 2.0) + 0.5) / 2.0;
                totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.46, 0.16) * uSpark.w / (1.0 + dot(toSpark, toSpark) * 0.045);
            `);
    };
    return material;
}

/** Depth material with the same vertex movement, so shadows follow the blocks. */
export function createBlockDepthMaterial() {
    const material = new MeshDepthMaterial();
    material.onBeforeCompile = injectRise;
    return material;
}
