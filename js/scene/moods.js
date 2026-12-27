import { Color, Vector3 } from "../../vendor/three.bundle.js?v=21";

/**
 * @typedef {object} Mood light and weather at a stop
 * @property {Color} top sky colour overhead
 * @property {Color} horizon colour of the haze; lighter than the mountains in front of it
 * @property {number} hazeDepth how far one can see into the haze, in blocks
 * @property {number} mist density of the mist on the lake
 * @property {number} clouds how much of the sky they cover, 0 to 1
 * @property {Color} moonLight colour and strength of the moon
 * @property {Vector3} moonAt direction towards the moon
 * @property {Color} glow light around `glowAt`
 * @property {Vector3} glowAt direction of the dawn or the distant storm
 * @property {number} sun 1 shows the sun at `glowAt`
 * @property {Vector3} light direction towards the light that casts shadows
 * @property {Color} lightColor
 * @property {number} lightPower
 * @property {Color} ambientSky
 * @property {Color} ambientGround
 * @property {number} ambientPower
 * @property {number} lamps strength of lanterns and windows
 * @property {number} stars
 * @property {number} fogSea sea of clouds below the summit, 0 to 1
 * @property {Color} fogSeaColor
 * @property {number} snow
 * @property {number} beacon strength of the light at the summit cross
 * @property {number} storm 1 allows lightning
 */

/** Cold moonlight. The lamps are the only warm thing in the valley. */
const night = {
    top: "#081522", horizon: "#2e485f", hazeDepth: 330, mist: 0.012, clouds: 0.85,
    moonLight: "#d9ecfb", moonAt: [-0.36, 0.235, -1],
    glow: "#000000", glowAt: [-0.88, 0.05, 0.42], sun: 0,
    light: [-0.72, 0.58, 0.5], lightColor: "#cfe0f2", lightPower: 2.5,
    ambientSky: "#8fa9c4", ambientGround: "#4a4d5a", ambientPower: 0.75,
    lamps: 1, stars: 0.8, fogSea: 0, fogSeaColor: "#6b7686", snow: 0.35,
    // Faintly visible from the lake: the destination of the ride.
    beacon: 0.4, storm: 0,
};

/** Slightly dimmer, so the lit project screens stand out. */
const screening = { ...night, lightPower: 1.7, ambientPower: 0.6, lamps: 0.8, snow: 0.25, mist: 0.008 };

const MOODS = {
    night,
    screening,
    /** The last project: the night starts to pale. */
    firstLight: {
        ...screening, top: "#14233a", horizon: "#4c5872", glow: "#4a2f2c",
        ambientSky: "#93a2c6", ambientGround: "#5a5160", ambientPower: 0.75, stars: 0.5, beacon: 0.5,
    },
    /** The finale of the portfolio: the sun comes up over a sea of clouds. */
    dawn: {
        ...night, top: "#25446c", horizon: "#6c7690", hazeDepth: 420, mist: 0, clouds: 0.75,
        moonLight: "#3a4654", glow: "#ff9d45", glowAt: [-0.95, 0.07, 0.31], sun: 1,
        light: [-0.9, 0.27, 0.45], lightColor: "#ffbd80", lightPower: 3.6,
        ambientSky: "#8ea3cc", ambientGround: "#6b5560", ambientPower: 0.9,
        lamps: 0.6, stars: 0.12, fogSea: 1, fogSeaColor: "#8d8fa3", snow: 0.12, beacon: 0.5,
    },
    /** The finale of the services page: a storm below the summit, lit by the cross. */
    storm: {
        ...night, top: "#08111a", horizon: "#223840", hazeDepth: 420, mist: 0, glow: "#2f7484",
        light: [-0.86, 0.3, 0.42], lightColor: "#bfe9f1", lightPower: 2.3, ambientPower: 0.6,
        lamps: 0.9, fogSea: 1, snow: 0.15, beacon: 1, storm: 1,
    },
};

/**
 * One night: moonlight at the lake, first light at the last project, sunrise at the summit.
 * @param {keyof typeof MOODS} name
 * @returns {Mood}
 */
export function createMood(name) {
    return Object.fromEntries(Object.entries(MOODS[name]).map(([key, value]) => [
        key,
        typeof value === "string" ? new Color(value) : Array.isArray(value) ? new Vector3(...value) : value,
    ]));
}
