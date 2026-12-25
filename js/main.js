import { BlockEditor } from "./scene/BlockEditor.js?v=16";
import { BlockPointer } from "./scene/BlockPointer.js?v=16";
import { ValleyScene } from "./scene/ValleyScene.js?v=16";
import { Flights } from "./ui/Flights.js?v=16";
import { FrameMonitor } from "./ui/FrameMonitor.js?v=16";
import { Navigation } from "./ui/Navigation.js?v=16";
import { rememberOpening, wasOpeningSeen } from "./ui/openingSeen.js?v=16";
import { PointerInput } from "./ui/PointerInput.js?v=16";
import { ScrollRide } from "./ui/ScrollRide.js?v=16";
import { setupCopyButtons } from "./ui/setupCopyButtons.js?v=16";
import { showFlatPage } from "./ui/showFlatPage.js?v=16";
import { createValley } from "./world/createValley.js?v=16";

/** Longest step for flying blocks; bigger steps would push them through the ground. */
const MAX_FRAME_SECONDS = 1 / 20;
/** Longest step for camera and opening, so they keep real time even on very slow devices. */
const MAX_TRAVEL_SECONDS = 0.4;
/** Time the browser gets to bring lost 3D back, e.g. after the computer slept. */
const RECOVERY_MS = 4000;

const canvas = document.getElementById("valley");
const stops = [...document.querySelectorAll("[data-stop]")];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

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

function startValley() {
    const valley = createValley();
    // The opening plays once, at the lake; everyone else glides in over the finished valley.
    const instant = calm || !startsWithScenery || ride.position > 0.5 || wasOpeningSeen();
    rememberOpening();
    const scene = new ValleyScene(canvas, valley, {
        compact: Math.min(innerWidth, innerHeight) < 640, instant, stops: stops.map(stop => stop.dataset.stop),
    });
    const { journey } = scene;
    // Reduced motion keeps the browser's plain jumps.
    const flights = calm ? null : new Flights({ ride, journey, stops });
    const editor = new BlockEditor(valley.world, scene);
    const input = new PointerInput(canvas, { pointer: new BlockPointer(valley.world, scene), editor });
    const monitor = new FrameMonitor(() => scene.reduceQuality());

    addEventListener("keydown", event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.target.matches("input, textarea")) return;
        if (/^[1-9]$/.test(event.key)) navigation.go(Number(event.key) - 1);
    });

    const resize = () => scene.resize(innerWidth, innerHeight);
    addEventListener("resize", resize);
    resize();
    journey.update(ride.position, 0);
    if (instant && !calm) journey.arrive();

    let recovery;
    canvas.addEventListener("webglcontextlost", () => {
        recovery = setTimeout(() => showFlatPage("the graphics connection was lost"), RECOVERY_MS);
    });
    canvas.addEventListener("webglcontextrestored", () => clearTimeout(recovery));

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
        scene.render({ time, dt: travel });
        if (elapsed < 1) monitor.tick(elapsed);
    };

    // The page only switches to the valley once a frame has really been drawn.
    drawFrame(last);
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
    startValley();
} catch (error) {
    // Without WebGL the page falls back to a painted sky and plain project pictures.
    console.warn("3D valley unavailable, showing the flat page.", error);
    showFlatPage(error);
    addEventListener("scroll", () => navigation.update(ride.current), { passive: true });
    navigation.update(ride.current);
}
