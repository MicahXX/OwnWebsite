/**
 * Where everything stands in the valley. One unit is one block; +x is east,
 * +z is south (towards the lake and the opening camera), y is altitude.
 */

export const SIZE = Object.freeze({ x: 208, y: 132, z: 176 });

/** Height of the lake surface; the surrounding valley floor starts just above it. */
export const WATER_LEVEL = 11.55;

export const LAKE = Object.freeze({ x: 104, z: 131, rx: 62, rz: 27 });

/** The monument spelling the name on the north shore of the lake. */
export const LETTERS = Object.freeze({ centerX: 104, z: 93, baseY: 13, depth: 4 });

/** Where the knight stands: the middle of the top of the I. */
export const KNIGHT = Object.freeze({ x: 88.5, y: 37, z: 95 });

export const SUMMIT = Object.freeze({ x: 142, z: 13 });

/** Summit cross, measured in blocks above the summit: top, crossbar, and reach of the bar to each side. */
export const CROSS = Object.freeze({ height: 21, arm: 14, reach: 6 });

export const STATIONS = Object.freeze({ valley: { x: 28, z: 92 }, summit: { x: 138, z: 27 } });

export const HUT = Object.freeze({ x: 64, z: 56 });

/** Project screens in ride order. `width`/`height` are the picture size in blocks. */
export const SCREENS = Object.freeze([
    { name: "pgnp", x: 174, z: 82, width: 22, height: 12, image: "img/pgnp.webp", href: "https://pgnpevents.com/" },
    { name: "hqtiers", x: 132, z: 45, width: 22, height: 12, image: "img/hqtiers.webp", href: "https://modrinth.com/mod/hqtiers" },
    { name: "stressbots", x: 186, z: 50, width: 22, height: 12, image: "img/stressbots.webp", href: "https://modrinth.com/plugin/betterstressbots" },
    { name: "deathban", x: 161, z: 26, width: 22, height: 10, image: "img/deathban.webp", href: "https://modrinth.com/plugin/deathbanplugin" },
]);
