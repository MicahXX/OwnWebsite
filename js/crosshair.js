import { calm } from "./loop.js?v=25";

/** The crosshair editor of Sweaty, small enough for this page. Whatever is drawn works on the enemy next to it. */
const SIZE = 15;
const MIDDLE = 7;
const EMPTY = "#10201a";
/** Where the enemy stands in the picture, as shares of its size. */
const ENEMY = { left: 0.46, right: 0.75, top: 0.2 };
/** Seconds until a shield can block again, like in Minecraft. */
const DISABLED = 5;

const SHAPES = {
    Plus: (x, y) => (x === MIDDLE && Math.abs(y - MIDDLE) < 5) || (y === MIDDLE && Math.abs(x - MIDDLE) < 5),
    Gap: (x, y) => [x, y].includes(MIDDLE) && Math.abs(x - MIDDLE) + Math.abs(y - MIDDLE) > 1 && Math.abs(x - MIDDLE) + Math.abs(y - MIDDLE) < 6,
    Circle: (x, y) => Math.round(Math.hypot(x - MIDDLE, y - MIDDLE)) === 5 || (x === MIDDLE && y === MIDDLE),
    Corners: (x, y) => {
        const a = Math.abs(x - MIDDLE);
        const b = Math.abs(y - MIDDLE);
        return (a === 5 && b > 2 && b < 6) || (b === 5 && a > 2 && a < 6) || a + b === 0;
    },
};

const editor = document.getElementById("editor");
const target = document.getElementById("target");
const sight = document.getElementById("sight");
const shapes = document.getElementById("shapes");
const view = target.querySelector(".view");
const state = document.getElementById("shield-state");
const pixels = new Uint8Array(SIZE * SIZE);
editor.width = editor.height = SIZE * 20;
sight.width = sight.height = SIZE;
let ink = 1;
let red = false;
let ready = 0;

function paint() {
    const grid = editor.getContext("2d");
    const aim = sight.getContext("2d");
    aim.clearRect(0, 0, SIZE, SIZE);
    grid.fillStyle = "#2a4a3c";
    grid.fillRect(0, 0, editor.width, editor.height);
    pixels.forEach((on, i) => {
        const x = i % SIZE;
        const y = Math.floor(i / SIZE);
        grid.fillStyle = on ? "#ffffff" : x === MIDDLE || y === MIDDLE ? "#173026" : EMPTY;
        grid.fillRect(x * 20 + 1, y * 20 + 1, 18, 18);
        if (!on) return;
        aim.fillStyle = red ? "#ff3b3b" : "#ffffff";
        aim.fillRect(x, y, 1, 1);
    });
}

function use(shape) {
    pixels.forEach((_, i) => { pixels[i] = shape?.(i % SIZE, Math.floor(i / SIZE)) ? 1 : 0; });
    paint();
}

/** Draws on all four sides at once, like the Mirror button in the mod. */
function stroke({ clientX, clientY }, start) {
    const { left, top, width } = editor.getBoundingClientRect();
    const x = Math.floor((clientX - left) / width * SIZE);
    const y = Math.floor((clientY - top) / width * SIZE);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    if (start) ink = pixels[y * SIZE + x] ? 0 : 1;
    for (const a of [x, SIZE - 1 - x]) for (const b of [y, SIZE - 1 - y]) pixels[b * SIZE + a] = ink;
    paint();
}

function aimAt(x, y) {
    sight.style.left = `${x * 100}%`;
    sight.style.top = `${y * 100}%`;
    const reached = x > ENEMY.left && x < ENEMY.right && y > ENEMY.top;
    if (reached === red) return;
    red = reached;
    paint();
}

/** Small sparks fly off where the enemy is hit. */
function sparks(x, y) {
    for (let i = 0; i < 14; i++) {
        const spark = document.createElement("i");
        spark.style.left = `${x * 100}%`;
        spark.style.top = `${y * 100}%`;
        target.append(spark);
        const angle = Math.random() * Math.PI * 2;
        const far = 50 + Math.random() * 110;
        spark.animate([
            { transform: "scale(1)", opacity: 1 },
            { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far + 50}px) scale(0.2)`, opacity: 0 },
        ], { duration: 450 + Math.random() * 350, easing: "cubic-bezier(0.1, 0.7, 0.4, 1)" }).onfinish = () => spark.remove();
    }
}

function hit(x, y) {
    if (!calm) {
        sparks(x, y);
        view.animate([
            { transform: "scale(1)" }, { transform: "scale(1.035) rotate(-0.5deg)", offset: 0.25 }, { transform: "scale(1.01) rotate(0.3deg)", offset: 0.6 }, { transform: "scale(1)" },
        ], { duration: 300 });
    }
    if (ready) return;
    target.classList.add("disabled");
    state.textContent = "Shield disabled";
    ready = setTimeout(() => {
        ready = 0;
        target.classList.remove("disabled");
        state.textContent = "Shield ready";
    }, DISABLED * 1000);
}

editor.addEventListener("pointerdown", event => {
    editor.setPointerCapture(event.pointerId);
    stroke(event, true);
});
editor.addEventListener("pointermove", event => { if (event.buttons) stroke(event, false); });
function place({ clientX, clientY }) {
    const { left, top, width, height } = target.getBoundingClientRect();
    const spot = [(clientX - left) / width, (clientY - top) / height];
    aimAt(...spot);
    return spot;
}
target.addEventListener("pointermove", place);
target.addEventListener("click", event => {
    const spot = place(event);
    if (red) hit(...spot);
});
document.getElementById("hit").addEventListener("click", () => {
    aimAt(0.6, 0.62);
    hit(0.6, 0.62);
});
target.addEventListener("pointerleave", () => aimAt(0.4, 0.55));

for (const [name, shape] of [...Object.entries(SHAPES), ["Clear", null]]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.addEventListener("click", () => use(shape));
    shapes.append(button);
}
use(SHAPES.Corners);
aimAt(0.4, 0.55);
