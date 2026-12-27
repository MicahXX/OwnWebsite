/** Block ids. Values are stored in a Uint8Array, 0 is always air. */
export const Block = Object.freeze({
    AIR: 0, STONE: 1, DIRT: 2, GRASS: 3, SNOW: 4, SAND: 5, LOG: 6, NEEDLES: 7, SNOWY_NEEDLES: 8,
    PLASTER: 9, PLANK: 10, DARK_WOOD: 11, ROOF: 12, WINDOW: 13, LANTERN: 14, LETTER: 15,
    ACCENT: 16, STEEL: 17, PATH: 19, DARK_STONE: 20, BEACON: 21,
});

/**
 * Look of every block: side colour, optional top colour, how much single blocks
 * differ in brightness, whether the block gives off lamp light (`glow`) or only shines itself (`shine`). Cold stone,
 * snow and dark spruce, warm wood around the lamps, paper white for the name.
 * @type {Record<number, {side: string, top?: string, jitter: number, glow?: number, shine?: boolean}>}
 */
export const BLOCK_STYLE = {
    [Block.STONE]: { side: "#4b4f56", jitter: 0.12 },
    [Block.DIRT]: { side: "#3d3936", jitter: 0.1 },
    [Block.GRASS]: { side: "#38393a", top: "#46524c", jitter: 0.14 },
    [Block.SNOW]: { side: "#7d8591", top: "#a3acb8", jitter: 0.05 },
    [Block.SAND]: { side: "#3a3835", jitter: 0.1 },
    [Block.LOG]: { side: "#3d322b", jitter: 0.12 },
    [Block.NEEDLES]: { side: "#2f3b3a", top: "#3a4a47", jitter: 0.2 },
    [Block.SNOWY_NEEDLES]: { side: "#34403f", top: "#8f99a5", jitter: 0.1 },
    [Block.PLASTER]: { side: "#9a948a", jitter: 0.04 },
    [Block.PLANK]: { side: "#614e3d", jitter: 0.14 },
    [Block.DARK_WOOD]: { side: "#362b21", jitter: 0.1 },
    [Block.ROOF]: { side: "#33343a", top: "#a3acb8", jitter: 0.06 },
    [Block.WINDOW]: { side: "#eda94c", jitter: 0.1, glow: 11 },
    [Block.LANTERN]: { side: "#ffc069", jitter: 0.02, glow: 14 },
    [Block.LETTER]: { side: "#f2f1ed", top: "#ffffff", jitter: 0.03 },
    [Block.ACCENT]: { side: "#93dce8", jitter: 0.05 },
    [Block.STEEL]: { side: "#3f434b", jitter: 0.06 },
    [Block.PATH]: { side: "#38383b", top: "#625f5b", jitter: 0.14 },
    [Block.BEACON]: { side: "#c4f3fb", jitter: 0.02, shine: true },
    [Block.DARK_STONE]: { side: "#3c4048", jitter: 0.14 },
};
