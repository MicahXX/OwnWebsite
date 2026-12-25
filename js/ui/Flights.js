/** Time the text gets to fade out before the page jumps underneath it. */
const FADE_OUT_MS = 230;
/** The text returns shortly before the camera has fully come to rest. */
const EARLY_LANDING_MS = 800;

/**
 * Turns clicks on in-page links into camera flights: the text fades out, the page
 * jumps to the section unseen, the camera flies there directly, the text fades in.
 */
export class Flights {
    #ride;
    #journey;
    #stops;
    #timers = [];
    /** Stop the page is about to jump to, so the dock can point at it right away. */
    pending = null;

    /**
     * @param {{ride: import("./ScrollRide.js").ScrollRide, journey: import("../scene/Journey.js").Journey, stops: HTMLElement[]}} parts
     */
    constructor({ ride, journey, stops }) {
        this.#ride = ride;
        this.#journey = journey;
        this.#stops = stops;
        document.addEventListener("click", event => {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
            const link = event.target.closest('a[href^="#"]');
            const section = link && document.getElementById(link.hash.slice(1));
            if (!section) return;
            event.preventDefault();
            this.#go(section, link.hash);
        });
    }

    #go(section, hash) {
        this.#timers.forEach(clearTimeout);
        const stop = this.#stops.findIndex(element => section.contains(element));
        this.pending = stop;
        document.documentElement.classList.add("flying");
        this.#timers = [setTimeout(() => {
            section.scrollIntoView({ behavior: "instant", block: "start" });
            history.pushState(null, "", hash);
            this.#ride.jump();
            this.pending = null;
            const seconds = this.#journey.depart(stop);
            this.#timers.push(setTimeout(() => this.#land(section), seconds * 1000 - EARLY_LANDING_MS));
        }, FADE_OUT_MS)];
    }

    #land(section) {
        document.documentElement.classList.remove("flying");
        // Keyboard and screen reader users continue from the section they asked for.
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
    }
}
