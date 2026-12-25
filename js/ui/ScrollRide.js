const smooth = t => t * t * (3 - 2 * t);

/**
 * Maps page scroll to a ride position. While a section is on screen the ride
 * rests at its stop; the gaps between sections are the flight.
 */
export class ScrollRide {
    #sections;
    #ranges = [];
    #calm;
    position = 0;

    /**
     * @param {HTMLElement[]} sections one element per camera stop, in order
     * @param {{calm: boolean}} options `calm` cuts between stops instead of flying
     */
    constructor(sections, { calm }) {
        this.#sections = sections;
        this.#calm = calm;
        new ResizeObserver(() => this.measure()).observe(document.body);
        this.measure();
        this.position = this.#target();
    }

    measure() {
        this.#ranges = this.#sections.map(section => {
            const { top, height } = section.getBoundingClientRect();
            const start = top + scrollY;
            return { start, end: Math.max(start, start + height - innerHeight) };
        });
    }

    /** Index of the section currently resting on screen, or the closest one. */
    get current() {
        return Math.round(this.#target());
    }

    #target() {
        const last = this.#ranges.length - 1;
        for (let i = last; i > 0; i--) {
            const { start } = this.#ranges[i];
            const { end } = this.#ranges[i - 1];
            if (scrollY >= start) return i;
            if (scrollY > end) return i - 1 + smooth((scrollY - end) / (start - end));
        }
        return 0;
    }

    /** Takes over the scroll position at once, after the page was moved by script. */
    jump() {
        this.position = this.#target();
    }

    /** Follows the scroll position with a little inertia. */
    update(dt) {
        const target = this.#target();
        this.position = this.#calm ? Math.round(target) : this.position + (target - this.position) * (1 - Math.exp(-5.5 * dt));
        return this.position;
    }
}
