/** On narrow screens text rests below this share of the screen, with the scenery above it. */
const TEXT_TOP = 0.42;
const STRENGTH = 0.86;
/** Same condition as the stacked layout in the stylesheets. */
const STACKED = "(max-width: 760px), (max-aspect-ratio: 19/20)";

const clamp = value => Math.min(1, Math.max(0, value));

/**
 * Darkens the scenery on narrow screens while text scrolls across it, and clears it
 * again once the text has left. On wide screens text and scenery stand side by side.
 */
export class TextShade {
    #element;
    #columns;
    #stacked = matchMedia(STACKED);

    /**
     * @param {HTMLElement} element layer between scenery and text
     * @param {HTMLElement[]} columns all text columns of the page
     */
    constructor(element, columns) {
        this.#element = element;
        this.#columns = columns;
        const update = () => this.update();
        addEventListener("scroll", update, { passive: true });
        addEventListener("resize", update);
        update();
    }

    update() {
        this.#element.style.opacity = this.#stacked.matches ? (this.#coverage() * STRENGTH).toFixed(3) : 0;
    }

    /** How much text lies over the scenery, 0 to 1. */
    #coverage() {
        const height = innerHeight;
        return Math.max(0, ...this.#columns.map(column => {
            const { top, bottom } = column.getBoundingClientRect();
            const entered = clamp((TEXT_TOP * height - top - 12) / (0.16 * height));
            return entered * clamp(bottom / (0.2 * height));
        }));
    }
}
