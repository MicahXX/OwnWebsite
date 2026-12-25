import { WebGLRenderer } from "../../vendor/three.bundle.js?v=18";

/** From best looking to most likely to work. */
const ATTEMPTS = [
    { antialias: true, powerPreference: "high-performance" },
    { antialias: false, powerPreference: "default" },
    { antialias: false, powerPreference: "low-power" },
];

/**
 * Starts WebGL, falling back to simpler settings when the browser refuses.
 * @param {HTMLCanvasElement} canvas
 * @returns {WebGLRenderer}
 * @throws {Error} with the browser's own reason if no settings work
 */
export function createRenderer(canvas) {
    let reason = "";
    canvas.addEventListener("webglcontextcreationerror", event => { reason ||= event.statusMessage; });
    for (const settings of ATTEMPTS) {
        const context = canvas.getContext("webgl2", { alpha: false, stencil: false, ...settings });
        if (context) return new WebGLRenderer({ canvas, context });
    }
    throw new Error(reason || "The browser did not allow WebGL 2.");
}
