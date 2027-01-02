import { DISCOUNTS, ITEMS } from "./items.js?v=25";
import { calm } from "./loop.js?v=25";

/* The crafting table: whatever lies in it makes the receipt and the email. */

/** Pictures that only the crafting table needs. */
const CLOCK = {
    colors: { g: "#f2b632", w: "#fff6dc", k: "#3a2a18" },
    pixels: [
        ".....gggggg.....",
        "...ggwwwwwwgg...",
        "..gwwwwkwwwwwg..",
        "..gwwwwkwwwwwg..",
        ".gwwwwwkwwwwwwg.",
        ".gwwwwwkwwwwwwg.",
        ".gwwwwwkkkkwwwg.",
        ".gwwwwwwwwwwwwg.",
        ".gwwwwwwwwwwwwg.",
        "..gwwwwwwwwwwg..",
        "..gwwwwwwwwwwg..",
        "...ggwwwwwwgg...",
        ".....gggggg.....",
    ],
};
const CHEST = {
    colors: { o: "#2a1a0d", l: "#d99a4b", b: "#b0742f", k: "#e3e8ee" },
    pixels: [
        ".oooooooooooooo.",
        ".ollllllllllllo.",
        ".obbbbbbbbbbbbo.",
        ".obbbbbbbbbbbbo.",
        ".obbbbbbbbbbbbo.",
        ".ooooookkoooooo.",
        ".ollllokkollllo.",
        ".obbbbbkkbbbbbo.",
        ".obbbbbbbbbbbbo.",
        ".obbbbbbbbbbbbo.",
        ".obbbbbbbbbbbbo.",
        ".obbbbbbbbbbbbo.",
        ".oooooooooooooo.",
    ],
};

/** More of one thing than this is a case for an email. */
const MOST = 9;

const names = Object.keys(ITEMS);
const slots = [...document.querySelectorAll("[data-item]")];
const cells = [...document.querySelectorAll(".grid span")];
const chest = document.getElementById("chest");
const receipt = document.getElementById("lines");
const offer = document.getElementById("offer");
const total = document.getElementById("total");
const monthly = document.getElementById("monthly");
const mail = document.getElementById("order-mail");
/** How many of each thing, in the order in which they were put in. */
const order = new Map();

function paint(canvas, { pixels, colors }) {
    canvas.width = canvas.height = 16;
    const context = canvas.getContext("2d");
    const top = Math.floor((16 - pixels.length) / 2);
    pixels.forEach((line, y) => [...line].forEach((letter, x) => {
        if (!colors[letter]) return;
        context.fillStyle = colors[letter];
        context.fillRect(x, y + top, 1, 1);
    }));
    return canvas;
}

const picture = item => paint(document.createElement("canvas"), ITEMS[item] ?? CLOCK);
const icon = item => document.querySelector(`[data-item="${item}"] canvas`);
for (const slot of slots) paint(slot.querySelector("canvas"), ITEMS[slot.dataset.item] ?? CLOCK);
paint(chest, CHEST);

function pop(element) {
    if (!calm) element.animate([{ transform: "scale(0.8)" }, { transform: "scale(1.1)", offset: 0.5 }, { transform: "scale(1)" }], { duration: 320 });
}

/** Lets a picture fly in a small arc from an earlier place to where it is now. */
function fly(element, from) {
    const to = element.getBoundingClientRect();
    const [x, y] = [from.left - to.left, from.top - to.top];
    if (calm || (!x && !y)) return null;
    return element.animate([
        { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})`, transformOrigin: "0 0" },
        { transform: `translate(${x * 0.4}px, ${y * 0.5 - 50}px) scale(1.15)`, transformOrigin: "0 0", offset: 0.55 },
        { transform: "none", transformOrigin: "0 0" },
    ], { duration: 420, easing: "ease-in-out" });
}

/** Lays the things into the grid, more of the same as one stack with its number. */
function fill() {
    const before = new Map(cells.filter(cell => cell.firstChild).map(cell => [cell.dataset.holds, cell.firstChild.getBoundingClientRect()]));
    for (const cell of cells) {
        cell.replaceChildren();
        delete cell.dataset.holds;
    }
    [...order].forEach(([item, amount], i) => {
        const cell = cells[i];
        const stack = picture(item);
        cell.dataset.holds = item;
        cell.append(stack);
        if (amount > 1) cell.append(Object.assign(document.createElement("b"), { textContent: amount }));
        fly(stack, before.get(item) ?? icon(item).getBoundingClientRect());
    });
}

/** One more of a thing that is already in the grid flies onto its stack. */
function stackUp(item) {
    if (calm) return;
    const cell = cells.find(({ dataset }) => dataset.holds === item);
    const extra = picture(item);
    extra.className = "extra";
    cell.append(extra);
    const flight = fly(extra, icon(item).getBoundingClientRect());
    if (flight) flight.onfinish = () => extra.remove();
    else extra.remove();
}

function line(item) {
    const row = document.createElement("li");
    row.dataset.key = item;
    const name = ITEMS[item]?.name ?? "First month of care";
    const step = (label, sign, change) => {
        const button = Object.assign(document.createElement("button"), { type: "button", textContent: sign });
        button.setAttribute("aria-label", `${label} ${name}`);
        button.addEventListener("click", () => put(item, change));
        return button;
    };
    const steps = document.createElement("span");
    steps.className = "steps-of";
    if (item === "care") steps.append(step("Remove", "−", -1));
    else steps.append(step("One less", "−", -1), document.createElement("i"), step("One more", "+", 1));
    row.append(Object.assign(document.createElement("span"), { textContent: name }), steps, document.createElement("b"));
    if (!calm) row.animate([{ opacity: 0, transform: "translateX(-1.5rem)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "ease-out" });
    return row;
}

/** Keeps the lines that are already there, so only new ones move in and the focus stays on the buttons. */
function write(chosen, care) {
    const keys = care ? [...chosen, "care"] : chosen;
    for (const row of [...receipt.children]) if (!keys.includes(row.dataset.key)) row.remove();
    keys.forEach((item, i) => {
        let row = receipt.querySelector(`[data-key="${item}"]`);
        if (!row) {
            row = line(item);
            receipt.insertBefore(row, receipt.children[i] ?? null);
        }
        const amount = order.get(item);
        row.querySelector("b").textContent = `€${item === "care" ? care : ITEMS[item].price * amount}`;
        if (item === "care") return;
        row.querySelector("i").textContent = amount;
        row.querySelector("button:last-child").disabled = amount >= MOST;
    });
}

function craft() {
    const chosen = names.filter(name => order.has(name));
    const sum = key => chosen.reduce((all, name) => all + ITEMS[name][key] * order.get(name), 0);
    const count = chosen.reduce((all, name) => all + order.get(name), 0);
    const percent = DISCOUNTS.findLast(({ from }) => count >= from)?.percent ?? 0;
    const care = order.has("care") ? sum("care") : 0;
    const off = Math.round(sum("price") * percent / 100);
    const price = sum("price") - off + care;
    const next = DISCOUNTS.find(({ from }) => count < from);
    for (const slot of slots) slot.classList.toggle("chosen", order.has(slot.dataset.item));
    icon("care").parentElement.setAttribute("aria-pressed", order.has("care"));
    fill();
    write(chosen, care);
    chest.classList.toggle("empty", !count);
    const better = count && next ? `Add ${next.from - count === 1 ? "one more" : next.from - count} and get ${next.percent}% off.` : "";
    offer.replaceChildren();
    if (off) offer.append(Object.assign(document.createElement("b"), { textContent: `${percent}% off for ${count} projects` }), Object.assign(document.createElement("b"), { textContent: `−€${off}` }));
    if (better) offer.append(Object.assign(document.createElement("span"), { textContent: better }));
    total.textContent = `€${price}`;
    monthly.textContent = !count ? "Click on what you need." : care ? `after that ${order.has("website") ? "up to " : ""}€${care} a month` : "one time, no monthly costs";
    const lines = ["Hey Micah,", "", `What I need: ${chosen.map(name => `${order.get(name)}x ${ITEMS[name].name}`).join(", ")}`, `Monthly care: ${care ? "yes" : "no"}`];
    if (count) lines.push(`Price on your website: from €${price}${off ? `, ${percent}% off` : ""}${care ? ", with the first month of care" : ""}`);
    lines.push("When I need it: ", "My budget: ", "Links to things I like: ", "");
    mail.href = `mailto:${mail.dataset.mail}?subject=Project%20idea&body=${encodeURIComponent(lines.join("\r\n"))}`;
}

/** Puts something in or takes it out. Care is there or not, of everything else there can be more. */
function put(item, change) {
    const had = order.get(item) ?? 0;
    const amount = Math.min(item === "care" ? 1 : MOST, Math.max(0, had + change));
    if (amount === had) return;
    if (amount) order.set(item, amount);
    else order.delete(item);
    craft();
    if (had && amount > had) stackUp(item);
    pop(chest);
    pop(total);
}

for (const slot of slots) {
    const { item } = slot.dataset;
    slot.addEventListener("click", () => put(item, item === "care" && order.has(item) ? -1 : 1));
}
for (const cell of cells) cell.addEventListener("click", () => { if (cell.dataset.holds) put(cell.dataset.holds, -1); });
for (const link of document.querySelectorAll("[data-add]")) link.addEventListener("click", () => put(link.dataset.add, 1));
craft();
