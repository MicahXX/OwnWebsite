import { BlockEditor } from "./scene/BlockEditor.js?v=20";
import { BlockPointer } from "./scene/BlockPointer.js?v=20";
import { ValleyScene } from "./scene/ValleyScene.js?v=20";
import { enterGame } from "./ui/enterGame.js?v=20";
import { Flights } from "./ui/Flights.js?v=20";
import { FrameMonitor } from "./ui/FrameMonitor.js?v=20";
import { loadingScreen } from "./ui/loadingScreen.js?v=20";
import { Navigation } from "./ui/Navigation.js?v=20";
import { rememberOpening, wasOpeningSeen } from "./ui/openingSeen.js?v=20";
import { PointerInput } from "./ui/PointerInput.js?v=20";
import { ScrollRide } from "./ui/ScrollRide.js?v=20";
import { setupCopyButtons } from "./ui/setupCopyButtons.js?v=20";
import { showFlatPage } from "./ui/showFlatPage.js?v=20";
import { startPosition } from "./ui/startPosition.js?v=20";
import { createValley } from "./world/createValley.js?v=20";

/** Longest step for flying blocks; bigger steps would push them through the ground. */
const MAX_FRAME_SECONDS = 1 / 20;
/** Longest step for camera and opening, so they keep real time even on very slow devices. */
const MAX_TRAVEL_SECONDS = 0.4;
/** Time the browser gets to bring lost 3D back, e.g. after the computer slept. */
const RECOVERY_MS = 4000;
/** Pictures and fonts that take longer than this no longer hold up the page. */
const PATIENCE_MS = 6000;

const wait = ms => new Promise(resolve => { setTimeout(resolve, ms); });
/** Reports progress and gives the browser a moment to show it before the next heavy step. */
const report = share => { loadingScreen.progress(share); return wait(30); };

const canvas = document.getElementById("valley");
const stops = [...document.querySelectorAll("[data-stop]")];
/** Same condition as in the stylesheets: portrait screens show the text below the valley. */
const textBelow = matchMedia("(max-width: 760px), (max-aspect-ratio: 19/20)");
/** The knight only comes to windows that are at least as large as on a laptop, and used with a mouse or touchpad. */
const laptop = matchMedia("(min-width: 1024px) and (min-height: 520px) and (any-pointer: fine)");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

startPosition();
const navigation = new Navigation(document.getElementById("dock"), stops);
const ride = new ScrollRide(stops, { calm });
setupCopyButtons();

/** The first screen of the portfolio is all scenery; every other view has a text column on the left. */
const startsWithScenery = stops[0].dataset.stop === "lake";

/** Moves the shade behind the text once the visitor leaves the opening view. */
function updateShade() {
    document.documentElement.classList.toggle("riding", !startsWithScenery || scrollY > innerHeight * 0.4);
}

addEventListener("scroll", updateShade, { passive: true });
updateShade();

async function startValley() {
    await report(0.5);
    const valley = createValley();
    await report(0.7);
    // The opening plays once, at the lake; everyone else glides in over the finished valley.
    const instant = calm || !startsWithScenery || ride.position > 0.5 || wasOpeningSeen();
    rememberOpening();
    const scene = new ValleyScene(canvas, valley, {
        compact: Math.min(innerWidth, innerHeight) < 640, instant, stops: stops.map(stop => stop.dataset.stop),
        knight: startsWithScenery ? { calm } : null,
    });
    const { knight } = scene;
    let recovery;
    canvas.addEventListener("webglcontextlost", () => {
        recovery = setTimeout(() => showFlatPage("the graphics connection was lost"), RECOVERY_MS);
    });
    canvas.addEventListener("webglcontextrestored", () => clearTimeout(recovery));

    await scene.build(share => loadingScreen.progress(0.7 + share * 0.2));
    const { journey } = scene;
    // Reduced motion keeps the browser's plain jumps.
    const flights = calm ? null : new Flights({ ride, journey, stops });
    const editor = new BlockEditor(valley.world, scene);
    const input = new PointerInput(canvas, {
        pointer: new BlockPointer(valley.world, scene), editor, knight, onKnight: () => enterGame(knight, { calm }),
    });
    const monitor = new FrameMonitor(() => scene.reduceQuality());

    addEventListener("keydown", event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.target.matches("input, textarea")) return;
        if (/^[1-9]$/.test(event.key)) navigation.go(Number(event.key) - 1);
    });

    // The canvas ignores phone address bars, so sliding them in and out never redraws it at a new size.
    let size = "";
    const resize = () => {
        const { clientWidth, clientHeight } = canvas;
        if (size === `${clientWidth}x${clientHeight}`) return;
        size = `${clientWidth}x${clientHeight}`;
        scene.resize(clientWidth, clientHeight, innerHeight);
    };
    addEventListener("resize", resize);
    resize();
    journey.update(ride.position, 0);
    if (instant && !calm) journey.arrive();

    await report(0.95);
    await Promise.race([Promise.all([scene.screens.ready, document.fonts.ready]), wait(PATIENCE_MS)]);

    let last = performance.now();
    let time = 0;
    const drawFrame = now => {
        const elapsed = (now - last) / 1000;
        last = now;
        const dt = Math.min(MAX_FRAME_SECONDS, Math.max(0, elapsed));
        const travel = Math.min(MAX_TRAVEL_SECONDS, Math.max(0, elapsed));
        // Reduced motion freezes ambient movement; edits and debris still respond.
        if (!calm) time += dt;
        navigation.update(flights?.pending ?? ride.current);
        journey.update(ride.update(travel), travel);
        scene.rig.follow(journey.state.camera, input.offset, time, travel);
        scene.camera.updateMatrixWorld();
        input.update();
        editor.update(dt);
        const { classList } = document.documentElement;
        scene.textBeside = classList.contains("riding") && !classList.contains("flying") && !textBelow.matches;
        scene.knightWanted = laptop.matches && !textBelow.matches;
        scene.pointer = input.offset;
        scene.render({ time, dt: travel });
        if (elapsed < 1) monitor.tick(elapsed);
    };

    // One frame behind the cover: the browser prepares all graphics now, not during the opening.
    drawFrame(last);
    await loadingScreen.finish();
    last = performance.now();
    scene.renderer.setAnimationLoop(now => {
        try {
            drawFrame(now);
        } catch (error) {
            scene.renderer.setAnimationLoop(null);
            console.error(error);
            showFlatPage(error);
        }
    });
    document.documentElement.classList.add("valley-ready");
}

try {
    await startValley();
} catch (error) {
    // Without WebGL the page falls back to a painted sky and plain project pictures.
    console.warn("3D valley unavailable, showing the flat page.", error);
    showFlatPage(error);
    addEventListener("scroll", () => navigation.update(ride.current), { passive: true });
    navigation.update(ride.current);
}
