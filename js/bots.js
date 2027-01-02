import { calm, loop } from "./loop.js?v=26";

/** A small server to fill with bots, drawn from plain rectangles. Its buttons run the commands of the plugin. */
const MOST = 150;
const SHIRTS = ["#3b82c4", "#c4583b", "#5aa35a", "#8b5fc0", "#d0a23a", "#3aa6a0", "#b8476e", "#6f7d8c"];
const SKINS = ["#c68e6a", "#e0ad87", "#8a5a3c", "#f0c8a4"];
const TROUSERS = ["#2c3e66", "#3a3a44", "#4a3628"];
const GRAVITY = 1400;
/** How many hits a bot takes, and how many lines the chat keeps. */
const HEARTS = 3;
const LINES = 4;

const canvas = document.getElementById("bots");
const server = document.querySelector(".server");
const panel = document.getElementById("bot-panel");
const count = document.getElementById("bot-count");
const speed = document.getElementById("bot-tps");
const typed = document.getElementById("bot-command");
const log = document.getElementById("bot-log");
const add = document.getElementById("bot-add");
const modes = [...document.querySelectorAll("[data-mode]")];
const pick = list => list[Math.floor(Math.random() * list.length)];

let width = 0;
let height = 0;
/** Where the text ends. Nothing flies behind it. */
let open = 0;
let unit = 3;
let block = 30;
let mode = "walk";
let bots = [];
let hills = [];
let flakes = [];
let bits = [];
let waiting = 0;
let joined = 0;
let talking = 0;
let pointed = null;
/** The land does not move, so it is drawn once. */
const land = document.createElement("canvas");

const ground = x => hills[Math.max(0, Math.min(hills.length - 1, Math.floor(x / block)))];
/** Made up, but like on a real server: a tick may take 50 ms, after that everything gets slower. */
const tps = () => Math.min(20, 1000 / (6 + bots.length * 0.15 + bots.length ** 2 * 0.004));

function say(text) {
    log.append(Object.assign(document.createElement("li"), { textContent: text }));
    while (log.children.length > LINES) log.firstChild.remove();
}

function show() {
    const now = tps();
    count.textContent = bots.length;
    speed.textContent = now.toFixed(1);
    panel.style.setProperty("--load", now / 20);
    panel.dataset.state = now > 18 ? "good" : now > 12 ? "slow" : "bad";
    add.disabled = bots.length + waiting >= MOST;
}

function join() {
    const size = 0.8 + Math.random() * 0.35;
    bots.push({
        name: `StressBot_${++joined}`, size, hearts: HEARTS, hurt: 0, push: 0, x: Math.random() * width, y: open, fall: 0, way: Math.random() < 0.5 ? -1 : 1,
        speed: 40 + Math.random() * 55, step: Math.random() * 7, sky: Math.random(), talk: Math.random(),
        shirt: pick(SHIRTS), skin: pick(SKINS), trousers: pick(TROUSERS),
    });
    bots.sort((a, b) => a.size - b.size);
    say(`StressBot_${joined} joined the game`);
    show();
}

function puff(x, y, color) {
    if (calm) return;
    for (let i = 0; i < 9; i++) bits.push({ x: x + (Math.random() - 0.5) * unit * 6, y: y - Math.random() * unit * 16, rise: 20 + Math.random() * 50, life: 0.7, color });
}

/** Two rows of far mountains, then the ground with its trees. */
function build() {
    const ratio = Math.min(devicePixelRatio, 2);
    land.width = width * ratio;
    land.height = height * ratio;
    const context = land.getContext("2d");
    context.scale(ratio, ratio);
    for (const [size, base, tall, rock, snow, shift] of [[0.5, 7.2, 3.4, "#7fb0d8", "#b9d9f0", 0], [0.5, 5.2, 2.6, "#5f8fb9", "#d3e8f7", 40]]) {
        const s = block * size;
        for (let i = 0; i * s < width; i++) {
            const j = (i + shift) * 0.5;
            const top = height - block * base - s * Math.round(tall * (1.2 * Math.sin(j * 0.31) + Math.sin(j * 0.83 + 1) * 0.7 + Math.sin(j * 1.9) * 0.3));
            context.fillStyle = rock;
            context.fillRect(i * s, top, s + 1, height - top);
            context.fillStyle = snow;
            context.fillRect(i * s, top, s + 1, s * (1 + (i * 7) % 3));
        }
    }
    hills.forEach((top, i) => { if (i % 5 === 2 && (i * 7) % 3 !== 1) tree(context, i * block, top, 3 + (i * 3) % 2); });
    hills.forEach((top, i) => {
        for (let y = top, layer = 0; y < height; y += block, layer++) {
            const shade = (i * 7 + layer * 13) % 3;
            context.fillStyle = layer === 0 ? ["#7a5a41", "#805f46", "#735439"][shade] : layer === 1 ? ["#6b4f3a", "#745740", "#644a36"][shade] : ["#59616b", "#616a74", "#525a63"][shade];
            context.fillRect(i * block, y, block + 1, block + 1);
            context.fillStyle = "#00000014";
            for (let spot = 0; spot < 4; spot++) context.fillRect(i * block + ((i * 5 + spot * 3 + layer) % 8) * block / 8, y + ((i * 3 + spot * 5 + layer * 2) % 8) * block / 8, block / 8, block / 8);
        }
        context.fillStyle = ["#eef6fc", "#e4f0f9", "#f6fafd"][(i * 7) % 3];
        context.fillRect(i * block, top, block + 1, block * 0.35);
        for (let drip = 0; drip < 4; drip++) if ((i + drip * 3) % 5 < 3) context.fillRect(i * block + drip * block / 4, top, block / 4, block * 0.48);
    });
}

function tree(context, x, top, tall) {
    context.fillStyle = "#4b3424";
    context.fillRect(x + block * 0.3, top - block * tall, block * 0.4, block * tall);
    for (let row = 0; row < tall; row++) {
        const wide = block * (0.5 + row * 0.55);
        const y = top - block * (tall + 0.6 - row * 0.85);
        context.fillStyle = row % 2 ? "#2c5745" : "#264d3d";
        context.fillRect(x + block / 2 - wide, y, wide * 2, block * 0.62);
        context.fillStyle = "#eaf4fb";
        context.fillRect(x + block / 2 - wide, y, wide * 2, block * 0.2);
    }
}

function resize(w, h) {
    const before = width;
    width = w;
    height = h;
    open = server.offsetTop + server.offsetHeight;
    unit = w < 700 ? 3.2 : 4.8;
    block = unit * 10;
    let last = 3;
    hills = Array.from({ length: Math.ceil(w / block) + 1 }, (_, i) => {
        const wanted = Math.round(3 + 1.3 * Math.sin(i * 0.37) + 0.9 * Math.sin(i * 0.83 + 2));
        last += Math.sign(wanted - last);
        return h - block * last;
    });
    flakes = Array.from({ length: Math.round(w / 22) }, () => ({ x: Math.random() * w, y: Math.random() * h, speed: 25 + Math.random() * 45, size: 2 + Math.random() * 3 }));
    for (const bot of bots) bot.x *= before ? w / before : 1;
    build();
}

function drawBot(context, bot) {
    const u = unit * bot.size;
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
    context.fillRect(-2.5 * u, -18 * u, 1.2 * u, 3 * u);
    context.fillRect(1 * u, -16 * u, 1 * u, 1 * u);
    if (bot.hurt > 0) {
        context.fillStyle = "#ff2a2a80";
        context.fillRect(-2.5 * u, -18 * u, 5 * u, 18 * u);
    }
    context.restore();
}

function label(context, bot, text) {
    const y = bot.y - unit * bot.size * 18 - 10;
    context.font = "600 14px Inter, sans-serif";
    context.textAlign = "center";
    const w = context.measureText(text).width + 12;
    context.fillStyle = "#000000a0";
    context.fillRect(bot.x - w / 2, y - 16, w, 21);
    context.fillStyle = "#ffffff";
    context.fillText(text, bot.x, y);
}

const sky = bot => open + unit * 21 + bot.sky * Math.max(block, height - block * 3.5 - open - unit * 21);

function move(bot, dt) {
    bot.hurt -= dt;
    bot.step += dt * bot.speed * 0.16;
    bot.x += (bot.way * bot.speed * (mode === "fly" ? 2 : 1) + bot.push) * dt;
    bot.push *= 1 - Math.min(1, dt * 4);
    if (bot.x < 0 || bot.x > width) {
        bot.way = bot.x < 0 ? 1 : -1;
        bot.x = Math.max(0, Math.min(width, bot.x));
    }
    if (mode === "fly") {
        bot.fall = 0;
        bot.y += (sky(bot) + Math.sin(bot.step * 0.5) * 16 - bot.y) * Math.min(1, dt * 2);
        return;
    }
    const floor = ground(bot.x) + (bot.size - 0.8) * unit * 5;
    if (bot.y < floor - 1 || bot.fall < 0) {
        bot.fall += GRAVITY * dt;
        bot.y += bot.fall * dt;
        if (bot.fall > 0 && bot.y >= floor) [bot.y, bot.fall] = [floor, 0];
        return;
    }
    bot.fall = 0;
    bot.y += (floor - bot.y) * Math.min(1, dt * 14);
    // The jump starts early enough to be in the air at the edge of the next block.
    if (ground(bot.x + bot.way * bot.speed * 0.3) < ground(bot.x)) bot.fall = -Math.sqrt(2 * GRAVITY * block * 1.25);
}

/** Below 20 TPS the bots only move with every tick, so they stutter. */
let late = 0;
function tick(dt) {
    const now = tps();
    late += dt;
    if (now < 19.9 && late < 1.6 / now) return;
    for (let rest = late; rest > 0; rest -= 0.05) for (const bot of bots) move(bot, Math.min(0.05, rest));
    late = 0;
}

let next = 0;
const redraw = loop(canvas, {
    resize,
    draw(context, dt, time) {
        next -= dt;
        if (waiting && next <= 0) {
            waiting--;
            next = 0.07;
            join();
        }
        if (dt) tick(dt);
        else if (calm) for (const bot of bots) bot.y = mode === "fly" ? sky(bot) : ground(bot.x);

        context.fillStyle = "#ffffff66";
        for (let i = 0; i < 6; i++) {
            const wide = block * (3 + i % 3);
            const x = (i * 431 + time * (7 + i)) % (width + wide * 2) - wide;
            const y = open + block * (0.8 + (i * 37 % 20) / 12);
            context.fillRect(x, y, wide, block * 0.5);
            context.fillRect(x + block, y - block * 0.5, wide - block * 1.5, block * 0.5);
        }
        context.drawImage(land, 0, 0, width, height);
        for (const bot of bots) drawBot(context, bot);
        talking -= dt;
        if (talking > 0) for (const bot of bots) if (bot.talk < 14 / bots.length) label(context, bot, "Hello!");
        if (pointed) label(context, pointed, pointed.name);

        bits = bits.filter(bit => (bit.life -= dt) > 0);
        for (const bit of bits) {
            bit.y -= bit.rise * dt;
            context.globalAlpha = Math.min(1, bit.life * 2.5);
            context.fillStyle = bit.color;
            context.fillRect(bit.x, bit.y, unit * 1.4, unit * 1.4);
        }
        context.globalAlpha = 0.8;
        context.fillStyle = "#ffffff";
        for (const flake of flakes) {
            flake.y = (flake.y + flake.speed * dt) % height;
            if (flake.y > open) context.fillRect(flake.x + Math.sin(time + flake.speed) * 9, flake.y, flake.size, flake.size);
        }
        context.globalAlpha = 1;
    },
});

/** Shows the command of the plugin that does the same. */
function run(command) {
    typed.textContent = command;
    if (!calm) typed.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], { duration: 260, easing: `steps(${command.length})` });
    redraw();
}

function fill(amount) {
    waiting += Math.min(amount, MOST - bots.length - waiting);
    if (calm) while (waiting) { waiting--; join(); }
    show();
}

add.addEventListener("click", () => {
    fill(10);
    run("/start 10");
});
for (const button of modes) {
    button.addEventListener("click", () => {
        mode = button.dataset.mode;
        for (const other of modes) other.setAttribute("aria-pressed", other === button);
        run(`/stress mode ${mode}`);
    });
}
document.getElementById("bot-chat").addEventListener("click", () => {
    talking = 4;
    for (const bot of bots) bot.talk = Math.random();
    for (const bot of bots.slice(-LINES)) say(`<${bot.name}> Hello!`);
    run("/stress chat Hello!");
    if (calm) setTimeout(() => { talking = 0; redraw(); }, 4000);
});
// "To your location" is below the button that was just pressed.
document.getElementById("bot-tp").addEventListener("click", ({ currentTarget }) => {
    const box = currentTarget.getBoundingClientRect();
    const here = box.left + box.width / 2 - canvas.getBoundingClientRect().left;
    for (const bot of bots) {
        puff(bot.x, bot.y, "#b86bff");
        bot.x = Math.max(0, Math.min(width, here + (Math.random() - 0.5) * block * 5));
        bot.y = mode === "fly" ? sky(bot) : ground(bot.x) - block * (1 + Math.random() * 3);
        bot.fall = 0;
    }
    run("/stress tp");
});
document.getElementById("bot-stop").addEventListener("click", () => {
    for (const bot of bots) puff(bot.x, bot.y, "#ffffff");
    bots = [];
    waiting = 0;
    pointed = null;
    log.replaceChildren();
    show();
    run("/stress stop");
});

/** The bot in front at this place of the screen */
function find({ clientX, clientY }) {
    const box = canvas.getBoundingClientRect();
    const [x, y] = [clientX - box.left, clientY - box.top];
    return bots.findLast(bot => Math.abs(x - bot.x) < unit * bot.size * 3.5 && y < bot.y + 4 && y > bot.y - unit * bot.size * 19) ?? null;
}

canvas.addEventListener("pointermove", event => {
    pointed = find(event);
    canvas.style.cursor = pointed ? "pointer" : "";
});
canvas.addEventListener("pointerleave", () => { pointed = null; });
canvas.addEventListener("click", event => {
    const bot = find(event);
    if (!bot) return;
    bot.hurt = 0.3;
    bot.push = (Math.random() < 0.5 ? -1 : 1) * 260;
    bot.fall = -330;
    if (--bot.hearts === 0) {
        puff(bot.x, bot.y, "#ffffff");
        bots = bots.filter(other => other !== bot);
        pointed = null;
        say(`${bot.name} was slain by you`);
        show();
    }
    redraw();
});

// The bots join once somebody is there to see it.
new IntersectionObserver(([{ isIntersecting }], observer) => {
    if (!isIntersecting) return;
    observer.disconnect();
    fill(25);
    redraw();
}, { threshold: 0.35 }).observe(canvas);
show();
