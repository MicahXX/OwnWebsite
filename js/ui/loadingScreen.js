import { WORDMARK } from "../world/wordmark.js?v=23";

const LETTER_STARTS = [0, 29, 36, 58, 80];
/** Rows of the wordmark that land together as one piece. */
const COURSE = 2;
const LAND_MS = 360;
/** New pieces land one after the other, but never take longer than this in total. */
const SPREAD_MS = 340;
const PIECE_GAP_MS = 26;
/** Roughly how many files the page loads before the valley can be built. */
const EXPECTED_FILES = 50;
const FILES_SHARE = 0.45;

/**
 * Covers the page while everything loads. The name is built from the ground up, and the
 * share of pieces in place is the real progress. The stylesheet removes the cover as soon as
 * the page is `valley-ready` or `flat`, so it cannot get stuck if this script fails.
 */
class LoadingScreen {
    #pieces = [];
    #landed = 0;
    #busyUntil = 0;

    /** @param {HTMLElement} sign element that holds the name */
    constructor(sign) {
        const picture = LoadingScreen.#paintWordmark();
        const width = WORDMARK[0].length;
        const height = WORDMARK.length;
        for (let top = height - COURSE; top >= 0; top -= COURSE) {
            LETTER_STARTS.forEach((left, i) => {
                const span = (LETTER_STARTS[i + 1] ?? width) - left;
                const piece = document.createElement("i");
                Object.assign(piece.style, {
                    left: `${(left / width) * 100}%`, top: `${(top / height) * 100}%`,
                    width: `${(span / width) * 100}%`, height: `${(COURSE / height) * 100}%`,
                    backgroundImage: picture, backgroundSize: `${(width / span) * 100}% ${(height / COURSE) * 100}%`,
                    backgroundPosition: `${(left / (width - span)) * 100}% ${(top / (height - COURSE)) * 100}%`,
                });
                sign.append(piece);
                this.#pieces.push(piece);
            });
        }
        // Letters grow at slightly different speeds, always from the bottom up.
        const pace = [0, 1.7, 0.8, 2.4, 1.2];
        const order = this.#pieces.map((piece, i) => ({ piece, rank: Math.floor(i / 5) + pace[i % 5] }));
        this.#pieces = order.sort((a, b) => a.rank - b.rank).map(({ piece }) => piece);

        let files = 0;
        new PerformanceObserver((list, observer) => {
            files += list.getEntries().length;
            this.progress(Math.min(1, files / EXPECTED_FILES) * FILES_SHARE);
            if (files >= EXPECTED_FILES) observer.disconnect();
        }).observe({ type: "resource", buffered: true });
    }

    /** Draws the name once, block by block, with the warm lamp light of the valley at its feet. */
    static #paintWordmark() {
        const size = 2;
        const canvas = document.createElement("canvas");
        canvas.width = WORDMARK[0].length * size;
        canvas.height = WORDMARK.length * size;
        const context = canvas.getContext("2d");
        const light = context.createLinearGradient(0, 0, 0, canvas.height);
        light.addColorStop(0, "#d9d8d4");
        light.addColorStop(0.6, "#f2f1ed");
        light.addColorStop(1, "#ffe9bd");
        WORDMARK.forEach((row, y) => [...row].forEach((cell, x) => {
            if (cell !== "#") return;
            context.globalAlpha = 0.93 + (((x * 7 + y * 13) % 5) / 5) * 0.07;
            context.fillStyle = light;
            context.fillRect(x * size, y * size, size, size);
        }));
        return `url(${canvas.toDataURL()})`;
    }

    /**
     * Lets pieces land until this share of the name stands. The delays are handed to the
     * browser at once, so the animation keeps running while the valley is being computed.
     * @param {number} share 0 to 1
     */
    progress(share) {
        const next = this.#pieces.slice(this.#landed, Math.round(share * this.#pieces.length));
        if (next.length === 0) return;
        const gap = Math.min(PIECE_GAP_MS, SPREAD_MS / next.length);
        next.forEach((piece, i) => {
            piece.style.transitionDelay = `${Math.round(i * gap)}ms`;
            piece.classList.add("landed");
        });
        this.#landed += next.length;
        this.#busyUntil = performance.now() + next.length * gap + LAND_MS;
    }

    /** Completes the name; resolves when the last piece has landed. */
    finish() {
        this.progress(1);
        return new Promise(resolve => { setTimeout(resolve, Math.max(0, this.#busyUntil - performance.now())); });
    }
}

const sign = document.querySelector("#loading .sign");

/** Shared by the page script, which reports how far the valley is. */
export const loadingScreen = new LoadingScreen(sign);
