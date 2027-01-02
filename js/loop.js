/** Visitors who asked their system for less motion get still pictures. */
export const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Keeps a canvas sharp and draws it again and again while it is on screen.
 * @param {HTMLCanvasElement} canvas
 * @param {{resize?: (width: number, height: number) => void, draw: (context: CanvasRenderingContext2D, dt: number, time: number) => void}} scene
 * @returns {() => void} draws one frame right away, for changes while nothing is moving
 */
export function loop(canvas, { resize, draw }) {
    const context = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let time = 0;

    function paint(dt) {
        if (!width) return;
        time += dt;
        context.clearRect(0, 0, width, height);
        draw(context, dt, time);
    }

    function step(now) {
        frame = requestAnimationFrame(step);
        paint(Math.min(0.05, (now - last) / 1000));
        last = now;
    }

    new ResizeObserver(() => {
        const ratio = Math.min(devicePixelRatio, 2);
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        context.scale(ratio, ratio);
        resize?.(width, height);
        paint(0);
    }).observe(canvas);

    if (!calm) {
        new IntersectionObserver(([{ isIntersecting }]) => {
            cancelAnimationFrame(frame);
            if (!isIntersecting) return;
            last = performance.now();
            frame = requestAnimationFrame(step);
        }).observe(canvas);
    }
    return () => paint(0);
}
