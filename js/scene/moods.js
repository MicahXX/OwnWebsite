import { Color, Vector3 } from "../../vendor/three.bundle.js?v=17";

/**
 * @typedef {object} Mood light and weather at a stop
 * @property {Color} top sky colour overhead
 * @property {Color} horizon sky colour at the horizon, also used for fog
 * @property {Color} glow light around `glowAt`
 * @property {Vector3} glowAt direction of the brightest part of the sky
 * @property {Vector3} light direction towards the light that casts shadows
 * @property {Color} lightColor
 * @property {number} lightPower
 * @property {Color} ambientSky
 * @property {Color} ambientGround
 * @property {number} ambientPower
 * @property {number} lamps strength of lanterns and windows
 * @property {number} stars
 * @property {number} fogSea sea of clouds below the summit, 0 to 1
 * @property {number} snow
 * @property {number} beacon strength of the light at the summit cross
 * @property {number} storm 1 allows lightning
 */

const night = {
    top: "#0a0a0b", horizon: "#17181a", glow: "#0a0c0d", glowAt: [0.2, 0.02, -1],
    light: [-0.55, 0.62, 0.72], lightColor: "#f1f3f4", lightPower: 2.4,
    ambientSky: "#c4c8cb", ambientGround: "#6a6a6e", ambientPower: 0.72,
    lamps: 0.8, stars: 0.6, fogSea: 0, snow: 0.35,
    // Faintly visible from the lake: the destination of the ride.
    beacon: 0.4, storm: 0,
};

const MOODS = {
    night,
    /** Slightly dimmer, so the lit project screens stand out. */
    screening: { ...night, light: [-0.5, 0.75, 0.4], lightPower: 1.9, lamps: 0.6, snow: 0.25 },
    /** The finale: a storm below the summit, lit by the cross and a cold band on the horizon. */
    storm: {
        ...night, top: "#070708", horizon: "#1a2629", glow: "#24535e", glowAt: [-0.88, 0.03, 0.42],
        light: [-0.86, 0.3, 0.42], lightColor: "#bfe9f1", lightPower: 2.3, ambientPower: 0.55,
        lamps: 0.8, stars: 0.9, fogSea: 1, snow: 0.15, beacon: 1, storm: 1,
    },
};

/**
 * The palette barely changes between moods, so the whole site stays one piece.
 * @param {keyof typeof MOODS} name
 * @returns {Mood}
 */
export function createMood(name) {
    return Object.fromEntries(Object.entries(MOODS[name]).map(([key, value]) => [
        key,
        typeof value === "string" ? new Color(value) : Array.isArray(value) ? new Vector3(...value) : value,
    ]));
}
