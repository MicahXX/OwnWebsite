import { WebGLRenderer } from "../../vendor/three.bundle.js?v=21";

/** From fastest to most likely to work. Edges are smoothed in the finishing pass, not by the canvas. */
const ATTEMPTS = [
    { powerPreference: "high-performance" },
    { powerPreference: "default" },
    { powerPreference: "low-power" },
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
        const context = canvas.getContext("webgl2", { alpha: false, stencil: false, antialias: false, ...settings });
        if (context) return new WebGLRenderer({ canvas, context });
    }
    throw new Error(reason || "The browser did not allow WebGL 2.");
}
