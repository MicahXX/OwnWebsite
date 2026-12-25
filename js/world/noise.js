/**
 * Deterministic hash and value-noise helpers. The valley is generated from these
 * on every visit, so the same coordinates must always give the same result.
 */

/**
 * Hashes an integer lattice point to [0, 1).
 * @param {number} x
 * @param {number} z
 * @param {number} [seed]
 * @returns {number}
 */
export function hash2(x, z, seed = 0) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smoothly interpolated value noise in [0, 1). */
export function noise2(x, z, seed = 0) {
    const xi = Math.floor(x);
    const zi = Math.floor(z);
    const fx = x - xi;
    const fz = z - zi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fz * fz * (3 - 2 * fz);
    const top = hash2(xi, zi, seed) * (1 - u) + hash2(xi + 1, zi, seed) * u;
    const bottom = hash2(xi, zi + 1, seed) * (1 - u) + hash2(xi + 1, zi + 1, seed) * u;
    return top * (1 - v) + bottom * v;
}

/** Fractal noise in [0, 1): several octaves of {@link noise2}. */
export function fbm(x, z, octaves = 4, seed = 0) {
    let sum = 0;
    let amplitude = 0.5;
    let total = 0;
    for (let i = 0; i < octaves; i++) {
        sum += noise2(x, z, seed + i * 17) * amplitude;
        total += amplitude;
        amplitude *= 0.5;
        x *= 2.03;
        z *= 2.03;
    }
    return sum / total;
}

/** Ridged fractal noise in [0, 1): sharp crests that read as mountain ridges. */
export function ridged(x, z, octaves = 4, seed = 0) {
    let sum = 0;
    let amplitude = 0.5;
    let total = 0;
    for (let i = 0; i < octaves; i++) {
        const crest = 1 - Math.abs(noise2(x, z, seed + i * 31) * 2 - 1);
        sum += crest * crest * amplitude;
        total += amplitude;
        amplitude *= 0.5;
        x *= 2.1;
        z *= 2.1;
    }
    return sum / total;
}

/** Clamps a value to [0, 1]. */
export const clamp01 = value => Math.min(1, Math.max(0, value));

/** Hermite step from 0 to 1 between the two edges. */
export function smoothstep(edge0, edge1, value) {
    const t = clamp01((value - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}
