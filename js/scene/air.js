import { Color, Vector3, Vector4 } from "../../vendor/three.bundle.js?v=23";
import { WATER_LEVEL } from "../world/layout.js?v=23";

/** Shared by everything that stands in the open, so sky, mist and light always match. */
export const airUniforms = {
    uTime: { value: 0 },
    uTop: { value: new Color() },
    uHorizon: { value: new Color() },
    uGlow: { value: new Color() },
    uGlowDirection: { value: new Vector3(0, 0, 1) },
    uMoonLight: { value: new Color() },
    uMoonDirection: { value: new Vector3(0, 0, 1) },
    /** Distance at which the haze begins, and how far one can see into it. */
    uHazeStart: { value: 100 },
    uHazeDepth: { value: 300 },
    /** Density of the mist that lies on the lake and the valley floor. */
    uMist: { value: 0 },
    /** Warm light the visitor carries: position and strength. */
    uSpark: { value: new Vector4(0, 0, 0, 0) },
};

/** Haze is always lighter than what stands in it, which turns ridges into silhouettes. */
export const AIR = /* glsl */`
    uniform float uTime, uHazeStart, uHazeDepth, uMist;
    uniform vec3 uTop, uHorizon, uGlow, uGlowDirection, uMoonLight, uMoonDirection;

    float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
    }

    float noise(vec2 p) {
        vec2 cell = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x), mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), f.x), f.y);
    }

    /** Colour of the haze in a direction: brighter towards the moon and the rising sun. */
    vec3 hazeColor(vec3 direction) {
        float toGlow = max(dot(direction, uGlowDirection), 0.0);
        float toMoon = max(dot(direction, uMoonDirection), 0.0);
        return uHorizon + uGlow * (pow(toGlow, 3.0) * 0.28 + pow(toGlow, 14.0) * 0.5) + uMoonLight * pow(toMoon, 9.0) * 0.16;
    }

    vec3 throughAir(vec3 color, vec3 world, vec3 eye) {
        const float FALLOFF = 0.15;
        vec3 ray = world - eye;
        float reach = length(ray);
        vec3 direction = ray / reach;
        float haze = 1.0 - exp(-max(0.0, reach - uHazeStart) / uHazeDepth);

        // Mist thins out with height. The mirror camera stands below the water, hence abs().
        float from = exp(-abs(eye.y - ${WATER_LEVEL.toFixed(2)}) * FALLOFF);
        float to = exp(-abs(world.y - ${WATER_LEVEL.toFixed(2)}) * FALLOFF);
        float climb = (abs(world.y - ${WATER_LEVEL.toFixed(2)}) - abs(eye.y - ${WATER_LEVEL.toFixed(2)})) * FALLOFF;
        float column = abs(climb) < 0.02 ? from : (from - to) / climb;
        float thickness = column * reach * uMist;
        vec3 air = hazeColor(direction);
        color = mix(color, air, haze);
        // Most of the valley stands above the mist and can skip the costly part.
        if (thickness < 0.01) return color;
        float drift = noise(world.xz * 0.045 + vec2(uTime * 0.05, uTime * 0.02)) * 0.7 + noise(world.xz * 0.13 - uTime * 0.07) * 0.3;
        float mist = 1.0 - exp(-thickness * (0.25 + 1.5 * drift));

        return mix(color, air * 1.25 + uMoonLight * 0.015, mist);
    }
`;

/** Replaces three's plain fog in a lit material with the shared air. */
export function injectAir(shader) {
    Object.assign(shader.uniforms, airUniforms);
    shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vAirWorld;")
        .replace("#include <fog_vertex>", /* glsl */`
            vec4 airWorld = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
                airWorld = instanceMatrix * airWorld;
            #endif
            vAirWorld = (modelMatrix * airWorld).xyz;
        `);
    shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vAirWorld;\n${AIR}`)
        .replace("#include <fog_fragment>", "gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vAirWorld, cameraPosition);");
}

/**
 * Puts a ready-made material into the shared air.
 * @template T
 * @param {T} material
 * @returns {T}
 */
export function inAir(material) {
    material.onBeforeCompile = injectAir;
    return material;
}
