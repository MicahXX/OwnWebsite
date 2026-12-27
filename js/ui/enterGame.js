const GAME = "nox-aeterna/";

/**
 * Leaves for Nox Aeterna, the game the knight comes from: he leaps at the window and breaks it with his sword.
 * @param {import("../scene/ValleyScene.js").ValleyScene} scene
 * @param {{calm: boolean}} options `calm` goes there without the animation
 */
export function enterGame(scene, { calm }) {
    const { knight } = scene;
    if (knight.called) return;
    if (calm) {
        knight.called = true;
        return void location.assign(GAME);
    }

    const { classList } = document.documentElement;
    classList.add("struck");
    scene.breakOut(() => location.assign(GAME));
    // The browser's back button may show this very page again.
    addEventListener("pageshow", event => {
        if (!event.persisted) return;
        classList.remove("struck");
        scene.mend();
    }, { once: true });
}
