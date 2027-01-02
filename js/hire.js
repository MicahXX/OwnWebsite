import { ITEMS } from "./items.js?v=25";
import { calm } from "./loop.js?v=25";
import { morph } from "./moon.js?v=25";

/** Seconds until the heading goes on to the next thing by itself. */
const TURN = 5;

/** Every pixel becomes `split` x `split` blocks. */
function shape({ pixels, colors, split }) {
    const cells = [];
    for (let row = 0; row < pixels.length * split; row++) {
        for (let column = 0; column < 16 * split; column++) {
            const color = colors[pixels[Math.floor(row / split)][Math.floor(column / split)]];
            if (color) cells.push({ column, row, color: [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) });
        }
    }
    return { cells, columns: 16 * split, rows: pixels.length * split };
}

/* The heading, its buttons and the blocks always show the same thing. */
const word = document.getElementById("word");
const picks = [...document.querySelectorAll("[data-pick]")];
const names = Object.keys(ITEMS);
let current = names[0];

function show(name) {
    current = name;
    morph(shape(ITEMS[name]));
    for (const pick of picks) pick.setAttribute("aria-pressed", pick.dataset.pick === name);
    if (word.textContent === name) return;
    word.textContent = name;
    if (calm) return;
    word.animate([
        { transform: "translateY(-0.6em) rotate(-4deg)", opacity: 0 }, { transform: "translateY(0.06em)", opacity: 1, offset: 0.6 }, { transform: "none" },
    ], { duration: 480, easing: "ease-out" });
}

// The moon stays for a moment before it turns into the first thing.
setTimeout(() => show(current), calm ? 0 : 1700);
const turn = calm ? 0 : setInterval(() => {
    if (scrollY < innerHeight) show(names[(names.indexOf(current) + 1) % names.length]);
}, TURN * 1000);
for (const pick of picks) {
    pick.addEventListener("click", () => {
        clearInterval(turn);
        show(pick.dataset.pick);
    });
}
