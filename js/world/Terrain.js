import { clamp01, fbm, noise2, ridged, smoothstep } from "./noise.js?v=20";
import { HUT, LAKE, LETTERS, SCREENS, SIZE, STATIONS, SUMMIT } from "./layout.js?v=20";

const VALLEY_FLOOR = 12;

/**
 * Height map of the valley. {@link Terrain.elevation} is a pure function that also
 * works outside the voxel world, so distant mountains continue the same landscape.
 */
export class Terrain {
    constructor() {
        /** Surface height per column: the number of solid blocks from the bottom. */
        this.heights = new Int16Array(SIZE.x * SIZE.z);
        /** Ground levels of the flattened building sites. */
        this.sites = { screens: [], hut: 0, valley: 0, summitStation: 0, summit: 0 };
        this.#fill();
        this.#flattenSites();
    }

    /** Natural elevation at any point of the landscape. */
    static elevation(x, z) {
        const north = Math.min(1.35, Math.max(0, (91 - z) / 91));
        const side = Math.min(1.8, Math.max(0, (Math.abs(x - 104) - 88) / 62));
        const south = Math.min(1.4, Math.max(0, (z - 330) / 120));
        const crest = ridged(x / 58 + 3.1, z / 58 + 7.7, 4, 5);
        const detail = fbm(x / 15, z / 15, 3, 9);

        // Behind the first range the land drops again, which leaves room for the sky.
        const behind = 0.3 + 0.7 * smoothstep(-130, 0, z);
        const slope = Math.pow(north, 1.15) * (34 + 26 * crest + 9 * detail) * behind;
        const walls = Math.pow(side, 1.2) * (12 + 32 * crest) * (0.45 + 0.55 * smoothstep(-60, 90, z));
        const distant = south * (16 + 40 * crest);
        const peak = Terrain.#cone(x, z, SUMMIT.x, SUMMIT.z, 44) * 40
            + Terrain.#cone(x, z, 54, 4, 40) * 12
            + Terrain.#cone(x, z, 212, 2, 46) * 28;
        const meadow = noise2(x / 13, z / 13, 3) * 1.8;
        return VALLEY_FLOOR + meadow * (1 - clamp01(north * 4)) + slope + walls + distant + peak * smoothstep(80, 40, z);
    }

    static #cone(x, z, cx, cz, radius) {
        const t = clamp01(1 - Math.hypot(x - cx, z - cz) / radius);
        return t * (0.45 + 0.55 * t);
    }

    /** Height of a column, clamped to the edges of the world. */
    at(x, z) {
        const cx = Math.min(SIZE.x - 1, Math.max(0, Math.floor(x)));
        const cz = Math.min(SIZE.z - 1, Math.max(0, Math.floor(z)));
        return this.heights[cz * SIZE.x + cx];
    }

    /** Runs `callback(x, z, height)` for a rectangle; a returned number becomes the new height. */
    shape(x0, x1, z0, z1, callback) {
        for (let z = Math.max(0, z0); z <= Math.min(SIZE.z - 1, z1); z++) {
            for (let x = Math.max(0, x0); x <= Math.min(SIZE.x - 1, x1); x++) {
                const index = z * SIZE.x + x;
                const next = callback(x, z, this.heights[index]);
                if (next !== undefined) this.heights[index] = next;
            }
        }
    }

    #fill() {
        this.shape(0, SIZE.x - 1, 0, SIZE.z - 1, (x, z) => {
            const height = Math.min(SIZE.y - 30, Math.floor(Terrain.elevation(x, z)));
            const wobble = (noise2(x / 9, z / 9, 21) - 0.5) * 0.22;
            const shore = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + wobble;
            if (shore < 1) return Math.max(5, Math.floor(11 - (1 - shore) * 14));
            return Math.max(12, height);
        });
    }

    #flattenSites() {
        this.shape(50, 158, LETTERS.z - 4, LETTERS.z + 8, () => LETTERS.baseY);
        this.shape(14, 58, 98, 134, (x, z, height) => (height > 11 ? 13 : height));

        this.sites.screens = SCREENS.map(({ x, z }) => {
            const level = this.at(x, z) + 1;
            this.shape(x - 13, x + 13, z - 3, z + 6, () => level);
            // Keep the sight line open: ground in front of the screen drops away.
            this.shape(x - 16, x + 16, z + 7, z + 40, (cx, cz, height) => Math.min(height, Math.floor(level - (cz - z - 6) * 0.35)));
            return level;
        });
        this.sites.hut = this.at(HUT.x, HUT.z) + 1;
        this.shape(HUT.x - 11, HUT.x + 11, HUT.z - 8, HUT.z + 10, () => this.sites.hut);
        this.sites.valley = 14;
        this.shape(STATIONS.valley.x - 7, STATIONS.valley.x + 7, STATIONS.valley.z - 6, STATIONS.valley.z + 7, () => 14);
        this.sites.summitStation = this.at(STATIONS.summit.x, STATIONS.summit.z);
        const { x, z } = STATIONS.summit;
        this.shape(x - 8, x + 8, z - 5, z + 7, () => this.sites.summitStation);
        this.sites.summit = this.at(SUMMIT.x, SUMMIT.z);
        this.shape(SUMMIT.x - 3, SUMMIT.x + 3, SUMMIT.z - 3, SUMMIT.z + 3, () => this.sites.summit);
    }
}
