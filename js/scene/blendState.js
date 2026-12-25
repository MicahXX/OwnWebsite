/**
 * Blends two states of the same shape into `out`. Works on nested objects whose
 * leaves are numbers, Colors or Vector3s.
 */
export function blendState(out, from, to, f) {
    for (const key of Object.keys(to)) {
        const target = to[key];
        if (typeof target === "number") out[key] = from[key] + (target - from[key]) * f;
        else if (target.isColor) out[key].lerpColors(from[key], target, f);
        else if (target.isVector3) out[key].lerpVectors(from[key], target, f);
        else blendState(out[key], from[key], target, f);
    }
    return out;
}

/** Deep copy of such a state. */
export function cloneState(state) {
    return Object.fromEntries(Object.entries(state).map(([key, value]) => [
        key,
        typeof value === "number" ? value : value.clone?.() ?? cloneState(value),
    ]));
}
