/** Block ids. Values are stored in a Uint8Array, 0 is always air. */
export const Block = Object.freeze({
    AIR: 0, STONE: 1, DIRT: 2, GRASS: 3, SNOW: 4, SAND: 5, LOG: 6, NEEDLES: 7, SNOWY_NEEDLES: 8,
    PLASTER: 9, PLANK: 10, DARK_WOOD: 11, ROOF: 12, WINDOW: 13, LANTERN: 14, LETTER: 15,
    ACCENT: 16, STEEL: 17, PATH: 19, DARK_STONE: 20, BEACON: 21,
});

/**
 * Look of every block: side colour, optional top colour, how much single blocks
 * differ in brightness, whether the block gives off lamp light (`glow`) or only shines itself (`shine`). The palette follows
 * the page: graphite greys, paper white for the name, cyan and gold as accents.
 * @type {Record<number, {side: string, top?: string, jitter: number, glow?: number, shine?: boolean}>}
 */
export const BLOCK_STYLE = {
    [Block.STONE]: { side: "#4a4a4e", jitter: 0.12 },
    [Block.DIRT]: { side: "#38383b", jitter: 0.1 },
    [Block.GRASS]: { side: "#38383b", top: "#48494b", jitter: 0.14 },
    [Block.SNOW]: { side: "#77787d", top: "#94959a", jitter: 0.05 },
    [Block.SAND]: { side: "#333336", jitter: 0.1 },
    [Block.LOG]: { side: "#2c2c2e", jitter: 0.12 },
    [Block.NEEDLES]: { side: "#36383a", top: "#424547", jitter: 0.2 },
    [Block.SNOWY_NEEDLES]: { side: "#3a3c3e", top: "#85878c", jitter: 0.1 },
    [Block.PLASTER]: { side: "#8d8c89", jitter: 0.04 },
    [Block.PLANK]: { side: "#4c4b4a", jitter: 0.14 },
    [Block.DARK_WOOD]: { side: "#2b2b2d", jitter: 0.1 },
    [Block.ROOF]: { side: "#303032", top: "#94959a", jitter: 0.06 },
    [Block.WINDOW]: { side: "#dcb366", jitter: 0.1, glow: 11 },
    [Block.LANTERN]: { side: "#e8c684", jitter: 0.02, glow: 14 },
    [Block.LETTER]: { side: "#f2f1ed", top: "#ffffff", jitter: 0.03 },
    [Block.ACCENT]: { side: "#93dce8", jitter: 0.05 },
    [Block.STEEL]: { side: "#3f3f44", jitter: 0.06 },
    [Block.PATH]: { side: "#38383b", top: "#5b5b5e", jitter: 0.14 },
    [Block.BEACON]: { side: "#c4f3fb", jitter: 0.02, shine: true },
    [Block.DARK_STONE]: { side: "#3b3b3f", jitter: 0.14 },
};
