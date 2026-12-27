import { Vector3 } from "../../vendor/three.bundle.js?v=19";
import { HUT, SCREENS, STATIONS, SUMMIT } from "../world/layout.js?v=19";

/**
 * @typedef {object} Framing
 * @property {number} fill share of the viewport width the subject takes up
 * @property {[number, number]} anchor where the subject sits, from -1 (left/bottom) to 1 (right/top)
 * @property {number} [lift] how much higher the subject moves in short windows, where it also gets smaller, so text below it stays clear
 * @property {Partial<Framing>} [low] changes for very low viewports, e.g. phones held sideways
 */

/**
 * @typedef {object} Stop
 * @property {Vector3} target what the camera looks at
 * @property {number} yaw degrees around the target; 0 is south of it, 90 is east
 * @property {number} pitch degrees above the target
 * @property {number} span width of the subject in blocks
 * @property {number} ride cable car position, 0 to 1
 * @property {Framing} wide framing for landscape viewports
 * @property {Framing} tall framing for portrait viewports
 * @property {string} [mood] light at this stop, see moods.js
 * @property {number} [screen] index of the project screen that is lit
 */

/**
 * All camera stops by name. A page section picks one with `data-stop="name"`.
 * @param {import("../world/Terrain.js").Terrain} terrain
 * @param {import("./CableCar.js").CableCar} cableCar
 * @returns {Record<string, Stop>}
 */
export function createStops(terrain, cableCar) {
    const { sites } = terrain;
    // Every section uses the same split: text in the left column, the valley on the right.
    // In portrait the text lies below; the longer it is, the higher the subject has to sit.
    const tall = (fill, height = 0.52) => ({ fill, anchor: [0, height] });
    const station = new Vector3(STATIONS.summit.x, sites.summitStation + 6, STATIONS.summit.z);
    const summit = new Vector3(SUMMIT.x + 0.5, sites.summit + 11, SUMMIT.z);
    const screenStops = Object.fromEntries(SCREENS.map((screen, i) => [screen.name, {
        target: new Vector3(screen.x, sites.screens[i] + 3 + screen.height / 2, screen.z),
        yaw: -9, pitch: 4, span: screen.width + 4, ride: 0.7 + i * 0.06,
        wide: { fill: 0.5, anchor: [0.42, 0.06] }, tall: tall(0.94),
        mood: i === SCREENS.length - 1 ? "firstLight" : "screening", screen: i,
    }]));

    return {
        // Portfolio page
        lake: {
            target: new Vector3(104, 25, 95), yaw: 0, pitch: 4, span: 97, ride: 0.1,
            wide: { fill: 0.56, anchor: [-0.3, -0.06], lift: 0.15, low: { fill: 0.46, anchor: [-0.42, 0.62] } },
            tall: { fill: 0.9, anchor: [0, 0.12], low: { anchor: [0, 0.4] } },
        },
        village: {
            target: new Vector3(34, 18, 110), yaw: 38, pitch: 17, span: 44, ride: 0.12,
            wide: { fill: 0.52, anchor: [0.45, 0] }, tall: tall(0.9, 0.66),
        },
        cabin: {
            target: cableCar.positionAt(0.24), yaw: 62, pitch: 14, span: 9, ride: 0.24,
            wide: { fill: 0.22, anchor: [0.5, 0.1] }, tall: tall(0.32, 0.68),
        },
        workshop: {
            target: new Vector3(HUT.x, sites.hut + 5, HUT.z), yaw: 24, pitch: 9, span: 20, ride: 0.64,
            wide: { fill: 0.4, anchor: [0.45, 0] }, tall: tall(0.62, 0.62),
        },
        ...screenStops,
        summit: {
            // Low behind the cross, looking out over the clouds into the sunrise.
            target: summit, yaw: 112, pitch: 3, span: 15, ride: 1, mood: "dawn",
            wide: { fill: 0.2, anchor: [0.44, 0.06] }, tall: tall(0.32, 0.62),
        },

        // Services page
        station: {
            target: station, yaw: -28, pitch: 3, span: 20, ride: 1,
            wide: { fill: 0.36, anchor: [0.45, -0.1] }, tall: tall(0.6, 0.64),
        },
        cableway: {
            target: cableCar.positionAt(0.5), yaw: 35, pitch: 9, span: 9, ride: 0.5,
            wide: { fill: 0.2, anchor: [0.45, 0.1] }, tall: tall(0.32, 0.68),
        },
        jetty: {
            target: new Vector3(44, 17, 112), yaw: 74, pitch: 10, span: 40, ride: 0.05,
            wide: { fill: 0.68, anchor: [0.45, 0] }, tall: tall(0.95),
        },
        peak: {
            target: summit, yaw: 150, pitch: 5, span: 15, ride: 1, mood: "storm",
            wide: { fill: 0.17, anchor: [0.45, 0.1] }, tall: tall(0.32, 0.62),
        },
    };
}
