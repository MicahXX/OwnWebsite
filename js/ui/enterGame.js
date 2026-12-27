const GAME = "nox-aeterna/";
/** He lifts his sword first, then the night closes in. */
const SALUTE_MS = 650;
const DUSK_MS = 1350;

/**
 * Leaves for Nox Aeterna, the game the knight comes from.
 * @param {import("../scene/Knight.js").Knight} knight
 * @param {{calm: boolean}} options `calm` goes there without the animation
 */
export function enterGame(knight, { calm }) {
    if (knight.called) return;
    knight.called = true;
    if (calm) return void location.assign(GAME);

    const dusk = document.createElement("div");
    dusk.className = "dusk";
    const { x, y } = knight.screenPosition;
    dusk.style.setProperty("--x", `${x}px`);
    dusk.style.setProperty("--y", `${y}px`);
    document.body.append(dusk);
    setTimeout(() => dusk.classList.add("falls"), SALUTE_MS);
    setTimeout(() => location.assign(GAME), SALUTE_MS + DUSK_MS);
    // The browser's back button may show this very page again.
    addEventListener("pageshow", event => {
        if (!event.persisted) return;
        dusk.remove();
        knight.called = false;
    }, { once: true });
}
