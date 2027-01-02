import { calm, loop } from "./loop.js?v=25";

/** Blocks along one side of the moon. */
const GRID = 46;
/** How far around the pointer blocks are pushed away, in pixels. */
const REACH = 95;
/** Fast clicks in a row that break the whole moon apart. */
const STRIKE = 6;
/** Seconds between two lights that run over the moon. */
const SWEEP = 6;

const canvas = document.getElementById("moon");
const stage = canvas.parentElement;
const pointer = { x: -999, y: -999 };
const blocks = [];
/** The hire page needs room for its text next to the blocks. */
const narrow = stage.classList.contains("services");
let stars = [];
let shape = null;
let redraw = null;
let area = { left: 0, top: 0, side: 1 };
let clicks = 0;
let lastClick = 0;

/** Reads the moon icon, every pixel of it is one block. */
async function readMoon() {
    const picture = new Image();
    picture.src = canvas.dataset.picture;
    await picture.decode();
    const small = document.createElement("canvas");
    small.width = small.height = GRID;
    const context = small.getContext("2d", { willReadFrequently: true });
    context.imageSmoothingQuality = "high";
    context.drawImage(picture, 0, 0, GRID, GRID);
    const { data } = context.getImageData(0, 0, GRID, GRID);
    const cells = [];
    for (let i = 0; i < GRID * GRID; i++) {
        const [r, g, b, alpha] = data.subarray(i * 4, i * 4 + 4);
        if (alpha >= 110) cells.push({ column: i % GRID, row: Math.floor(i / GRID), color: [r * 1.15, g * 1.15, b * 1.15] });
    }
    return { cells, columns: GRID, rows: GRID };
}

/** Gives every block its place in the shape. Spare blocks share one. */
function settle() {
    const { cells, columns, rows } = shape;
    const size = area.side / Math.max(columns, rows);
    const top = area.top + (area.side - rows * size) / 2;
    blocks.forEach((block, i) => {
        const cell = cells[i % cells.length];
        block.homeX = area.left + cell.column * size;
        block.homeY = top + cell.row * size;
        block.homeSize = size;
        block.place = cell.column / columns + cell.row / rows;
        block.goal = cell.color;
    });
}

/**
 * The blocks fly to a new shape.
 * @param {{cells: {column: number, row: number, color: number[]}[], columns: number, rows: number}} next
 */
export function morph(next) {
    // In a random order the blocks cross each other on the way.
    shape = { ...next, cells: [...next.cells].sort(() => Math.random() - 0.5) };
    while (blocks.length < shape.cells.length) {
        const { x = 0, y = 0, size = 1 } = blocks.length ? blocks[Math.floor(Math.random() * blocks.length)] : {};
        // Single blocks differ a little, as if they were different kinds of stone.
        blocks.push({ x, y, size, vx: 0, vy: 0, wait: 0, tone: 0.93 + Math.random() * 0.2, color: [...shape.cells[blocks.length].color] });
    }
    settle();
    for (const block of blocks) {
        block.wait = Math.random() * 0.35;
        if (calm) jump(block);
    }
    redraw?.();
}

function jump(block) {
    block.x = block.homeX;
    block.y = block.homeY;
    block.size = block.homeSize;
    block.color = [...block.goal];
}

function resize(width, height) {
    const upright = width < 760;
    const side = upright ? Math.min(width * (narrow ? 0.66 : 0.84), height * (narrow ? 0.29 : 0.46)) : Math.min(height * (narrow ? 0.66 : 0.8), width * (narrow ? 0.4 : 0.5));
    area = {
        side,
        left: upright ? (width - side) / 2 + (narrow ? 0 : width * 0.06) : width * (narrow ? 0.75 : 0.72) - side / 2,
        top: upright ? height * (narrow ? 0.05 : 0.1) : height * (narrow ? 0.46 : 0.43) - side / 2,
    };
    settle();
    const first = !stars.length;
    for (const block of blocks) {
        jump(block);
        if (!first || calm) continue;
        const angle = Math.random() * Math.PI * 2;
        block.x += Math.cos(angle) * width * 0.5;
        block.y += Math.sin(angle) * height * 0.7;
    }
    stars = Array.from({ length: Math.round(width * height / 11000) }, () => ({
        x: Math.random() * width, y: Math.random() * height, size: Math.random() < 0.15 ? 4 : 2, phase: Math.random() * 7,
    }));
}

/** Throws all blocks within `reach` away from a point. */
function burst(x, y, reach, power) {
    for (const block of blocks) {
        const dx = block.x - x;
        const dy = block.y - y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance > reach) continue;
        const push = power * (1 - distance / reach) * (0.6 + Math.random() * 0.8);
        block.vx += dx / distance * push;
        block.vy += dy / distance * push;
    }
}

function move(block, dt) {
    block.wait -= dt;
    if (block.wait > 0) return;
    const ease = Math.min(1, dt * 5);
    block.size += (block.homeSize - block.size) * ease;
    block.color.forEach((value, i) => { block.color[i] = value + (block.goal[i] - value) * ease; });
    const dx = block.x + block.size / 2 - pointer.x;
    const dy = block.y + block.size / 2 - pointer.y;
    const distance = Math.hypot(dx, dy);
    if (distance < REACH) {
        const push = (1 - distance / REACH) * 5200 * dt / (distance || 1);
        block.vx += dx * push;
        block.vy += dy * push;
    }
    const drag = Math.exp(-6.5 * dt);
    block.vx = (block.vx + (block.homeX - block.x) * 46 * dt) * drag;
    block.vy = (block.vy + (block.homeY - block.y) * 46 * dt) * drag;
    block.x += block.vx * dt;
    block.y += block.vy * dt;
}

function draw(context, dt, time) {
    context.fillStyle = "#cfe8ff";
    for (const star of stars) {
        context.globalAlpha = 0.25 + 0.3 * Math.sin(time * 0.9 + star.phase);
        if (context.globalAlpha > 0) context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
    const light = (time % SWEEP) / SWEEP * 3.4 - 0.7;
    for (const block of blocks) {
        if (dt) move(block, dt);
        const { x, y, size, tone, color: [r, g, b] } = block;
        const edge = Math.max(1, size * 0.14);
        const face = size - 1;
        context.fillStyle = `rgb(${r * tone} ${g * tone} ${b * tone})`;
        context.fillRect(x, y, face, face);
        context.fillStyle = "#ffffff38";
        context.fillRect(x, y, face, edge);
        context.fillStyle = "#00000040";
        context.fillRect(x, y + face - edge, face, edge);
        const glow = calm ? 0 : Math.exp(-((block.place - light) ** 2) * 60) * 0.6;
        if (glow < 0.02) continue;
        context.globalAlpha = glow;
        context.fillStyle = "#ffffff";
        context.fillRect(x, y, face, face);
        context.globalAlpha = 1;
    }
}

morph(await readMoon());
redraw = loop(canvas, { resize, draw });

if (!calm) {
    const place = ({ clientX, clientY }) => {
        const { left, top } = canvas.getBoundingClientRect();
        pointer.x = clientX - left;
        pointer.y = clientY - top;
    };
    const leave = () => { pointer.x = pointer.y = -999; };
    stage.addEventListener("pointermove", place);
    stage.addEventListener("pointerleave", leave);
    stage.addEventListener("pointercancel", leave);
    stage.addEventListener("pointerdown", event => {
        if (event.target.closest("a, button")) return;
        place(event);
        clicks = event.timeStamp - lastClick < 450 ? clicks + 1 : 1;
        lastClick = event.timeStamp;
        const strike = clicks % STRIKE === 0;
        burst(pointer.x, pointer.y, strike ? 4000 : 260, strike ? 5200 : 1500);
    });
    // A finger that is lifted no longer pushes.
    stage.addEventListener("pointerup", event => { if (event.pointerType !== "mouse") leave(); });
}
