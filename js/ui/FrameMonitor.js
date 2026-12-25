const SAMPLE_FRAMES = 50;
/** Very slow devices report after this time already, not after 50 slow frames. */
const SAMPLE_SECONDS = 2.5;
const MIN_FRAMES = 5;
const SLOW_FRAME_SECONDS = 1 / 42;

/** Watches the frame rate and reports when a device is struggling. */
export class FrameMonitor {
    #frames = 0;
    #elapsed = 0;
    #longest = 0;

    constructor(onSlow) {
        this.onSlow = onSlow;
    }

    tick(dt) {
        this.#frames++;
        this.#elapsed += dt;
        this.#longest = Math.max(this.#longest, dt);
        const complete = this.#frames >= SAMPLE_FRAMES || (this.#elapsed >= SAMPLE_SECONDS && this.#frames >= MIN_FRAMES);
        if (!complete) return;
        // A single hiccup, e.g. while loading, says nothing about the device.
        if ((this.#elapsed - this.#longest) / (this.#frames - 1) > SLOW_FRAME_SECONDS) this.onSlow();
        this.#frames = 0;
        this.#elapsed = 0;
        this.#longest = 0;
    }
}
