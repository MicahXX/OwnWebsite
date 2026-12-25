/** Longest stretch of work before the browser gets to draw, in milliseconds. */
const SLICE_MS = 12;

let sliceStart = performance.now();

/**
 * Pauses long calculations now and then so the page stays smooth and responsive.
 * Call it between steps; it only really waits once the current slice is used up.
 */
export async function breathe() {
    if (performance.now() - sliceStart < SLICE_MS) return;
    await new Promise(resolve => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => { port1.close(); resolve(); };
        port2.postMessage(null);
    });
    sliceStart = performance.now();
}
