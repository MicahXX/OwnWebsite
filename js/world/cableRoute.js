import { STATIONS } from "./layout.js?v=18";

/** Positions along the route (0 = valley, 1 = summit) where pylons hold the cable. */
const PYLON_STOPS = [0.3, 0.62];
const CABLE_CLEARANCE = 24;

/**
 * Computes the cable car route over the finished terrain.
 * @param {import("./Terrain.js").Terrain} terrain
 */
export function createCableRoute(terrain) {
    const { valley, summit } = STATIONS;
    const ground = t => ({ x: valley.x + (summit.x - valley.x) * t, z: valley.z + (summit.z - valley.z) * t });
    const supports = [
        { t: 0, y: terrain.sites.valley + 9 },
        ...PYLON_STOPS.map(t => ({ t, y: terrain.at(ground(t).x, ground(t).z) + CABLE_CLEARANCE })),
        { t: 1, y: terrain.sites.summitStation + 9 },
    ];

    /** Point on the cable, sagging slightly between two supports. */
    function pointAt(t) {
        const next = Math.max(1, supports.findIndex(support => support.t >= t));
        const a = supports[next - 1];
        const b = supports[next];
        const f = (t - a.t) / (b.t - a.t);
        const { x, z } = ground(t);
        return { x, y: a.y + (b.y - a.y) * f - Math.sin(Math.PI * f) * 3.2, z };
    }

    return { pointAt, pylons: supports.slice(1, -1).map(({ t, y }) => ({ ...ground(t), y })) };
}
