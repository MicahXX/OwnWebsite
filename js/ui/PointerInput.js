import { Vector2 } from "../../vendor/three.bundle.js?v=21";

const DRAG_TOLERANCE = 7;
/** Size of the hole; from far away a single block would be too small to notice. */
const RIDE_SMASH_RADIUS = 1.8;

/** Routes pointer events on the canvas to project links and the knight, or breaks the block under it. */
export class PointerInput {
    /** Pointer offset from the screen centre, -1 to 1. */
    offset = new Vector2();
    #pointer;
    #editor;
    #hover = null;
    #knight;
    #onKnight;

    constructor(canvas, { pointer, editor, knight = null, onKnight = () => {} }) {
        this.#knight = knight;
        this.#onKnight = onKnight;
        this.#pointer = pointer;
        this.#editor = editor;
        let press = null;

        addEventListener("pointermove", event => {
            if (event.pointerType !== "mouse") return;
            this.offset.set((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
            this.#hover = event.target === canvas ? { x: event.clientX, y: event.clientY } : null;
        }, { passive: true });
        canvas.addEventListener("pointerleave", () => { this.#hover = null; });
        canvas.addEventListener("pointerdown", event => { press = event.button !== 0 ? null : { x: event.clientX, y: event.clientY }; });
        // pointercancel fires when a touch turns into scrolling, so scrolling never breaks blocks.
        canvas.addEventListener("pointercancel", () => { press = null; });
        canvas.addEventListener("pointerup", event => {
            if (!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) > DRAG_TOLERANCE) return;
            press = null;
            this.#activate(event);
        });
        this.canvas = canvas;
    }

    #activate({ clientX, clientY }) {
        const hit = this.#pointer.pick(clientX, clientY);
        if (hit.knight) this.#onKnight();
        else if (hit.href) this.#open(hit.href);
        else if (hit.block) this.#editor.smash(hit.block, hit.direction.map(value => value * -7), RIDE_SMASH_RADIUS);
    }

    /** Uses the page's own link for the project, so it opens like any other link. */
    #open(href) {
        document.querySelector(`main a[href="${href}"]`)?.click();
    }

    /** Refreshes the outline under a resting mouse while the camera moves. */
    update() {
        const hit = this.#hover && this.#pointer.pick(this.#hover.x, this.#hover.y);
        const link = hit?.href || hit?.knight;
        if (this.#knight) this.#knight.noticed = Boolean(hit?.knight);
        this.#pointer.highlight(hit && !link ? hit.block : null, hit?.knight ? this.#knight.fire : null);
        this.canvas.style.cursor = link ? "pointer" : hit?.block ? "crosshair" : "";
    }
}
