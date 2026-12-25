import { Block } from "./blocks.js?v=16";
import { CROSS, HUT, LAKE, LETTERS, SCREENS, SIZE, STATIONS, SUMMIT } from "./layout.js?v=16";
import { hash2 } from "./noise.js?v=16";
import { WORDMARK } from "./wordmark.js?v=16";

/** Ground cover: snow higher up, bare rock on cliffs, grass and patchy snow in the valley. */
export function paintTerrain(world, terrain) {
    for (let z = 0; z < SIZE.z; z++) {
        for (let x = 0; x < SIZE.x; x++) {
            const height = terrain.at(x, z);
            const drop = height - Math.min(terrain.at(x - 1, z), terrain.at(x + 1, z), terrain.at(x, z - 1), terrain.at(x, z + 1));
            const patch = hash2(x >> 1, z >> 1, 4) * 6 + hash2(x >> 3, z >> 3, 8) * 8;
            const snowy = height + patch > 29;
            const lakeBed = height < 12;
            const cover = lakeBed ? Block.SAND : drop > 3 ? Block.STONE : snowy ? Block.SNOW : Block.GRASS;
            for (let y = 0; y < height; y++) {
                const depth = height - 1 - y;
                const rock = hash2(x >> 2, (z >> 2) + (y >> 1) * 91, 2) > 0.68 ? Block.DARK_STONE : Block.STONE;
                const soil = snowy ? rock : Block.DIRT;
                world.set(x, y, z, depth === 0 ? cover : depth < 3 && drop <= 5 ? soil : rock);
            }
        }
    }
}

export function buildLetters(world) {
    const { depth, baseY, z, centerX } = LETTERS;
    const x0 = Math.round(centerX - WORDMARK[0].length / 2);
    WORDMARK.forEach((row, rowIndex) => {
        const y = baseY + WORDMARK.length - 1 - rowIndex;
        [...row].forEach((cell, column) => {
            if (cell === "#") world.fill(x0 + column, y, z, x0 + column, y, z + depth - 1, Block.LETTER);
        });
    });
    // Footlights along the shore.
    for (let lampX = x0 + 4; lampX < x0 + WORDMARK[0].length; lampX += 11) world.set(lampX, baseY, z + 7, Block.LANTERN);
}

function plantTree(world, x, y, z, seed) {
    const height = 7 + Math.floor(hash2(x, z, seed) * 6);
    const frosted = y + hash2(x, z, 12) * 16 > 27;
    world.fill(x, y, z, x, y + 2, z, Block.LOG);
    for (let level = 2; level <= height; level++) {
        const rest = height - level;
        // Alternating wide and narrow rings give the layered spruce outline.
        const radius = Math.min(3, Math.floor(rest / 2.6) + (rest % 2 ? 1 : 0));
        for (let dz = -radius; dz <= radius; dz++) {
            for (let dx = -radius; dx <= radius; dx++) {
                if (Math.abs(dx) + Math.abs(dz) > radius + (radius > 1 ? 1 : 0)) continue;
                if (world.get(x + dx, y + level, z + dz) !== Block.AIR) continue;
                world.set(x + dx, y + level, z + dz, frosted ? Block.SNOWY_NEEDLES : Block.NEEDLES);
            }
        }
    }
    world.set(x, y + height + 1, z, frosted ? Block.SNOWY_NEEDLES : Block.NEEDLES);
}

/** Whether a column lies in the strip that is kept free for the cable car and its camera. */
function nearCable(x, z) {
    const { valley, summit } = STATIONS;
    const dx = summit.x - valley.x;
    const dz = summit.z - valley.z;
    const t = ((x - valley.x) * dx + (z - valley.z) * dz) / (dx * dx + dz * dz);
    if (t < 0 || t > 1) return false;
    const distance = Math.abs((x - valley.x) * dz - (z - valley.z) * dx) / Math.hypot(dx, dz);
    return distance < 6 || (t < 0.36 && z < 80 && distance < 34);
}

/** Spruce forest on a jittered grid, leaving buildings and sight lines clear. */
export function plantForest(world, terrain) {
    const clearings = [
        [46, 162, LETTERS.z - 7, LETTERS.z + 14],
        [10, 62, 96, 138],
        [HUT.x - 13, HUT.x + 24, HUT.z - 9, HUT.z + 26],
        [STATIONS.valley.x - 9, STATIONS.valley.x + 14, STATIONS.valley.z - 10, STATIONS.valley.z + 12],
        [STATIONS.summit.x - 14, STATIONS.summit.x + 14, STATIONS.summit.z - 12, STATIONS.summit.z + 14],
        ...SCREENS.map(({ x, z }) => [x - 16, x + 16, z - 4, z + 34]),
    ];
    for (let gz = 4; gz < SIZE.z - 5; gz += 5) {
        for (let gx = 4; gx < SIZE.x - 5; gx += 5) {
            const x = gx + Math.floor(hash2(gx, gz, 1) * 4) - 2;
            const z = gz + Math.floor(hash2(gx, gz, 2) * 4) - 2;
            const height = terrain.at(x, z);
            const cliff = Math.abs(terrain.at(x + 1, z) - terrain.at(x - 1, z)) + Math.abs(terrain.at(x, z + 1) - terrain.at(x, z - 1)) > 4;
            const density = z > 60 && z < 90 ? 0.92 : height > 46 ? 0.28 : 0.62;
            const nearLake = Math.hypot((x - LAKE.x) / (LAKE.rx + 5), (z - LAKE.z) / (LAKE.rz + 5)) < 1;
            // The south shore stays bare because the opening camera looks across it.
            if (nearLake || cliff || height > 62 || z > 150 || hash2(gx, gz, 3) > density) continue;
            if (nearCable(x, z)) continue;
            if (clearings.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) continue;
            plantTree(world, x, height, z, 6);
        }
    }
}

/** Alpine farmhouse: plastered ground floor, timber upper floor, snowy gable roof. */
function buildChalet(world, x, y, z, width, depth) {
    const x1 = x + width - 1;
    const z1 = z + depth - 1;
    world.fill(x, y, z, x1, y + 2, z1, Block.PLASTER);
    world.fill(x, y + 3, z, x1, y + 5, z1, Block.PLANK);
    world.fill(x - 1, y + 3, z1 + 1, x1 + 1, y + 3, z1 + 1, Block.DARK_WOOD);
    for (let step = 0; step <= Math.ceil(width / 2); step++) {
        const left = x - 1 + step;
        const right = x1 + 1 - step;
        if (left > right) break;
        world.fill(left, y + 5 + step, z - 1, right, y + 5 + step, z1 + 2, Block.ROOF);
        if (right - left > 3) world.fill(left + 2, y + 5 + step, z, right - 2, y + 5 + step, z1, Block.PLANK);
    }
    for (let wx = x + 1; wx < x1; wx += 3) {
        world.set(wx, y + 1, z1, Block.WINDOW);
        world.set(wx, y + 4, z1, Block.WINDOW);
    }
    for (let wz = z + 1; wz < z1; wz += 3) {
        world.set(x1, y + 1, wz, Block.WINDOW);
        world.set(x1, y + 4, wz, Block.WINDOW);
        world.set(x, y + 4, wz, Block.WINDOW);
    }
    world.fill(x + Math.floor(width / 2), y, z1, x + Math.floor(width / 2), y + 1, z1, Block.DARK_WOOD);
    const chimney = { x: x + 2, y: y + 11, z: z + 2 };
    world.fill(chimney.x, y + 6, chimney.z, chimney.x, chimney.y, chimney.z, Block.STONE);
    return { x: chimney.x + 0.5, y: chimney.y + 1, z: chimney.z + 0.5 };
}

function buildChurch(world, x, y, z) {
    buildChalet(world, x, y, z - 11, 7, 10);
    world.fill(x + 1, y, z, x + 5, y + 13, z + 4, Block.PLASTER);
    for (const wy of [y + 3, y + 10]) {
        world.set(x + 3, wy, z + 4, Block.WINDOW);
        world.set(x + 5, wy, z + 2, Block.WINDOW);
    }
    // Onion dome, the usual top for a village church around here.
    [3, 3, 2, 2, 1, 1, 0, 0, 0].forEach((radius, level) => {
        for (let dz = -radius; dz <= radius; dz++)
            for (let dx = -radius; dx <= radius; dx++)
                if (Math.abs(dx) + Math.abs(dz) <= radius * 1.6) world.set(x + 3 + dx, y + 14 + level, z + 2 + dz, Block.ROOF);
    });
}

/** Village on the west shore. Returns chimney positions for the smoke. */
export function buildVillage(world) {
    const y = 13;
    world.fill(16, y - 1, 110, 57, y - 1, 112, Block.PATH);
    world.fill(37, y - 1, 100, 39, y - 1, 130, Block.PATH);
    const chimneys = [
        buildChalet(world, 41, y, 101, 9, 8),
        buildChalet(world, 26, y, 101, 9, 8),
        buildChalet(world, 15, y, 115, 8, 9),
        buildChalet(world, 26, y, 116, 8, 8),
        buildChalet(world, 42, y, 115, 7, 7),
    ];
    buildChurch(world, 15, y, 105);
    for (const [x, z] of [[36, 109], [40, 113], [52, 109], [24, 113], [36, 124], [55, 113], [40, 130]]) {
        world.fill(x, y, z, x, y + 1, z, Block.DARK_WOOD);
        world.set(x, y + 2, z, Block.LANTERN);
    }
    // Jetty into the lake.
    world.fill(46, y - 1, 125, 60, y - 1, 126, Block.PLANK);
    world.set(60, y, 125, Block.LANTERN);
    return chimneys;
}

export function buildHut(world, terrain) {
    const y = terrain.sites.hut;
    const chimney = buildChalet(world, HUT.x - 6, y, HUT.z - 5, 11, 8);
    world.fill(HUT.x - 7, y - 1, HUT.z + 4, HUT.x + 7, y - 1, HUT.z + 6, Block.PLANK);
    for (const x of [HUT.x - 7, HUT.x + 7]) {
        world.fill(x, y, HUT.z + 6, x, y + 1, HUT.z + 6, Block.DARK_WOOD);
        world.set(x, y + 2, HUT.z + 6, Block.LANTERN);
    }
    // Woodpile.
    world.fill(HUT.x + 6, y, HUT.z - 3, HUT.x + 7, y + 2, HUT.z + 1, Block.LOG);
    return chimney;
}

/** Open cable car station: the cabin hangs between the two side walls. */
function buildStation(world, { x, z }, y) {
    world.fill(x - 7, y, z - 5, x - 5, y + 9, z + 4, Block.PLASTER);
    world.fill(x + 5, y, z - 5, x + 7, y + 9, z + 4, Block.PLASTER);
    world.fill(x - 8, y + 10, z - 6, x + 8, y + 10, z + 5, Block.ROOF);
    world.fill(x - 6, y + 11, z - 5, x + 6, y + 11, z + 4, Block.ROOF);
    world.fill(x - 8, y + 8, z + 5, x + 8, y + 9, z + 5, Block.DARK_WOOD);
    for (const wx of [x - 6, x + 6]) {
        world.fill(wx, y + 2, z + 4, wx, y + 4, z + 4, Block.WINDOW);
        world.set(wx, y + 7, z + 5, Block.LANTERN);
    }
}

export function buildStations(world, terrain) {
    buildStation(world, STATIONS.valley, terrain.sites.valley);
    buildStation(world, STATIONS.summit, terrain.sites.summitStation);
}

export function buildPylons(world, terrain, pylons) {
    for (const pylon of pylons) {
        const x = Math.round(pylon.x);
        const z = Math.round(pylon.z);
        const top = Math.round(pylon.y);
        for (let y = terrain.at(x, z) - 1; y < top; y++) {
            world.fill(x - 1, y, z, x, y, z + 1, Block.STEEL);
        }
        world.fill(x - 3, top, z - 1, x + 2, top, z + 1, Block.STEEL);
        world.set(x, top + 1, z, Block.ACCENT);
    }
}

/** Timber frames that carry the project pictures. */
export function buildScreens(world, terrain) {
    SCREENS.forEach(({ x, z, width, height }, i) => {
        const y = terrain.sites.screens[i];
        const half = width / 2;
        world.fill(x - half - 1, y + 2, z - 1, x + half, y + 3 + height, z, Block.DARK_WOOD);
        for (const leg of [x - half + 1, x + half - 3]) world.fill(leg, y, z - 1, leg + 1, y + 1, z, Block.DARK_WOOD);
        world.fill(x - half - 2, y + 4 + height, z - 2, x + half + 1, y + 4 + height, z + 1, Block.ROOF);
        for (let lamp = x - half; lamp <= x + half; lamp += 7) world.set(lamp, y, z + 3, Block.LANTERN);
    });
}

/** Summit cross: a dark steel frame around a shining core, on a stepped plinth. */
export function buildSummitCross(world, terrain) {
    const y = terrain.sites.summit;
    const { x, z } = SUMMIT;
    const { height, arm, reach } = CROSS;
    world.fill(x - 3, y, z - 3, x + 3, y, z + 3, Block.DARK_STONE);
    world.fill(x - 2, y + 1, z - 2, x + 2, y + 1, z + 2, Block.STONE);
    world.fill(x - 1, y + 2, z, x + 1, y + height, z, Block.STEEL);
    world.fill(x - reach - 1, y + arm - 1, z, x + reach + 1, y + arm + 1, z, Block.STEEL);
    world.fill(x, y + 2, z, x, y + height - 1, z, Block.BEACON);
    world.fill(x - reach, y + arm, z, x + reach, y + arm, z, Block.BEACON);
    for (const lampX of [x - 3, x + 3]) for (const lampZ of [z - 3, z + 3]) world.set(lampX, y + 1, lampZ, Block.LANTERN);
}
