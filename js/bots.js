import { calm, loop } from "./loop.js?v=24";

/** A small server to fill with bots, drawn from plain rectangles. */
const MOST = 150;
const SHIRTS = ["#3b82c4", "#c4583b", "#5aa35a", "#8b5fc0", "#d0a23a", "#3aa6a0", "#b8476e", "#6f7d8c"];
const SKINS = ["#c68e6a", "#e0ad87", "#8a5a3c", "#f0c8a4"];
const TROUSERS = ["#2c3e66", "#3a3a44", "#4a3628"];

const canvas = document.getElementById("bots");
const count = document.getElementById("bot-count");
const log = document.getElementById("bot-log");
const add = document.getElementById("bot-add");
const modes = [...document.querySelectorAll("[data-mode]")];
const pick = list => list[Math.floor(Math.random() * list.length)];

let width = 0;
let height = 0;
let unit = 3;
let mode = "walk";
let bots = [];
let hills = [];

const ground = x => hills[Math.max(0, Math.min(hills.length - 1, Math.floor(x / (unit * 8))))];

function join(amount) {
    for (let i = 0; i < amount && bots.length < MOST; i++) {
        bots.push({
            x: Math.random() * width, y: -Math.random() * height * 0.7, fall: 0, way: Math.random() < 0.5 ? -1 : 1, speed: 18 + Math.random() * 34,
            step: Math.random() * 7, depth: Math.random(), sky: 0.12 + Math.random() * 0.5, talk: Math.random() * 4,
            shirt: pick(SHIRTS), skin: pick(SKINS), trousers: pick(TROUSERS),
        });
        const line = document.createElement("li");
        line.textContent = `StressBot_${bots.length} joined the game`;
        log.append(line);
    }
    while (log.children.length > 4) log.firstChild.remove();
    bots.sort((a, b) => a.depth - b.depth);
    count.textContent = `${bots.length} bots online`;
    add.disabled = bots.length >= MOST;
}

function resize(w, h) {
    width = w;
    height = h;
    unit = w < 700 ? 2.5 : 4;
    const block = unit * 8;
    hills = Array.from({ length: Math.ceil(w / block) + 1 }, (_, i) => h - block * Math.round(3 + 1.4 * Math.sin(i * 0.21) + Math.sin(i * 0.53 + 2)));
    for (const bot of bots) bot.x = Math.min(bot.x, w);
}

function drawGround(context) {
    const block = unit * 8;
    hills.forEach((top, i) => {
        for (let y = top, layer = 0; y < height; y += block, layer++) {
            const shade = (i * 7 + layer * 13) % 3;
            context.fillStyle = layer === 0 ? ["#e9f3fb", "#dcebf7", "#f4f9fd"][shade] : layer === 1 ? ["#6b4f3a", "#745740", "#644a36"][shade] : ["#59616b", "#616a74", "#525a63"][shade];
            context.fillRect(i * block, y, block + 1, block + 1);
        }
    });
}

function drawBot(context, bot, time) {
    const u = unit;
    const swing = mode === "fly" ? 1 : Math.round(Math.sin(bot.step) * 2);
    context.save();
    context.translate(Math.round(bot.x), Math.round(bot.y));
    context.scale(bot.way, 1);
    context.fillStyle = bot.trousers;
    context.fillRect(-2 * u + swing * u * 0.6, -6 * u, 2.4 * u, 6 * u);
    context.fillRect(-0.4 * u - swing * u * 0.6, -6 * u, 2.4 * u, 6 * u);
    context.fillStyle = bot.shirt;
    context.fillRect(-2 * u, -13 * u, 4 * u, 7 * u);
    context.fillStyle = "#00000030";
    context.fillRect(-0.8 * u + swing * u * 0.5, -12.5 * u, 1.8 * u, 6 * u);
    context.fillStyle = bot.skin;
    context.fillRect(-2.5 * u, -18 * u, 5 * u, 5 * u);
    context.fillStyle = "#3a2a20";
    context.fillRect(-2.5 * u, -18 * u, 5 * u, 1.5 * u);
    context.fillRect(1 * u, -16 * u, 1 * u, 1 * u);
    context.restore();
    if (mode !== "chat" || (time + bot.talk) % 4 > 1.3) return;
    context.font = `600 ${unit * 4.4}px Inter, sans-serif`;
    context.textAlign = "center";
    const w = unit * 15;
    context.fillStyle = "#000000a8";
    context.fillRect(bot.x - w / 2, bot.y - 26 * u, w, 6.4 * u);
    context.fillStyle = "#ffffff";
    context.fillText("Hello!", bot.x, bot.y - 21.4 * u);
}

function move(bot, dt) {
    bot.x += bot.way * bot.speed * (mode === "fly" ? 2.4 : mode === "chat" ? 0 : 1) * dt;
    bot.step += dt * (mode === "chat" ? 0 : bot.speed * 0.28);
    if (bot.x < 0 || bot.x > width) {
        bot.way = bot.x < 0 ? 1 : -1;
        bot.x = Math.max(0, Math.min(width, bot.x));
    }
    if (mode === "fly") {
        bot.fall = 0;
        bot.y += (height * bot.sky + Math.sin(bot.step * 0.4) * 14 + unit * 18 - bot.y) * Math.min(1, dt * 2);
        return;
    }
    const floor = ground(bot.x) + bot.depth * unit * 2;
    if (bot.y < floor - 1) {
        bot.fall += 900 * dt;
        bot.y = Math.min(floor, bot.y + bot.fall * dt);
    } else {
        bot.fall = 0;
        // One block up at a time, like a player who keeps jumping.
        bot.y += (floor - bot.y) * Math.min(1, dt * 14);
    }
}

const redraw = loop(canvas, {
    resize,
    draw(context, dt, time) {
        drawGround(context);
        for (const bot of bots) {
            if (dt) move(bot, dt);
            else if (calm) bot.y = mode === "fly" ? height * bot.sky + unit * 18 : ground(bot.x);
            drawBot(context, bot, time);
        }
    },
});

add.addEventListener("click", () => {
    join(10);
    redraw();
});
for (const button of modes) {
    button.addEventListener("click", () => {
        mode = button.dataset.mode;
        for (const other of modes) other.setAttribute("aria-pressed", other === button);
        redraw();
    });
}
// The bots drop in once somebody is there to see it.
new IntersectionObserver(([{ isIntersecting }], observer) => {
    if (!isIntersecting) return;
    observer.disconnect();
    join(25);
    redraw();
}, { threshold: 0.4 }).observe(canvas);
