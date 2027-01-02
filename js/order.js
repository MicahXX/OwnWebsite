import { DISCOUNTS, ITEMS } from "./items.js?v=29";
import { calm } from "./loop.js?v=29";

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
const paper = receipt.parentElement;
const stamp = document.getElementById("stamp");
const offer = document.getElementById("offer");
const total = document.getElementById("total");
const monthly = document.getElementById("monthly");
const mail = document.getElementById("order-mail");
/** How much is in the order, as a badge in the dock */
const cart = document.querySelector('.dock a[href="#order"]')?.appendChild(Object.assign(document.createElement("span"), { className: "cart" }));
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
    row.append(document.createElement("i"), Object.assign(document.createElement("span"), { textContent: ITEMS[item]?.name ?? "First month of care" }), document.createElement("b"));
    if (!calm) row.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], { duration: 280, easing: "steps(9)" });
    return row;
}

/** The buttons next to a thing: "Add" first, then less and more with the number in between. */
function choose(slot) {
    const { item } = slot.dataset;
    const name = ITEMS[item]?.name ?? "Monthly care";
    const button = (className, text, label, change) => {
        const made = Object.assign(document.createElement("button"), { type: "button", className, textContent: text });
        made.setAttribute("aria-label", label);
        made.addEventListener("click", () => {
            put(item, change);
            // The button that was pressed may be gone now.
            if (!made.offsetParent) slot.querySelector(order.has(item) ? ".more, .remove" : ".add").focus({ preventScroll: true });
        });
        return made;
    };
    const buttons = [button("add", "Add", `Add: ${name}`, 1)];
    if (item === "care") buttons.push(button("remove", "Remove", `Remove: ${name}`, -1));
    else buttons.push(button("less", "−", `One less: ${name}`, -1), document.createElement("output"), button("more", "+", `One more: ${name}`, 1));
    slot.querySelector(".amount").append(...buttons);
}

/** Takes a line off the paper. What flies away is only a picture of it. */
function tear(row) {
    if (!calm) {
        const scrap = row.cloneNode(true);
        scrap.className = "torn";
        scrap.inert = true;
        Object.assign(scrap.style, { top: `${row.offsetTop}px`, left: `${row.offsetLeft}px`, width: `${row.offsetWidth}px` });
        paper.append(scrap);
        scrap.animate([{ transform: "none" }, { transform: "translate(18%, -0.5rem) rotate(-3deg)", offset: 0.35 }, { transform: "translate(70%, 7rem) rotate(14deg)", opacity: 0 }], { duration: 480, easing: "ease-in" }).onfinish = () => scrap.remove();
    }
    row.remove();
}

/** The total counts to the new price. Screen readers wait for the last number. */
let shown = 0;
let counting = 0;
function countTo(price) {
    cancelAnimationFrame(counting);
    const from = shown;
    const start = performance.now();
    total.parentElement.setAttribute("aria-busy", "true");
    const step = now => {
        const t = calm ? 1 : Math.min(1, Math.max(0, now - start) / 400);
        shown = Math.round(from + (price - from) * (1 - (1 - t) ** 3));
        total.textContent = `€${shown}`;
        if (t < 1) counting = requestAnimationFrame(step);
        else total.parentElement.setAttribute("aria-busy", "false");
    };
    step(start);
}

/** A better discount is stamped onto the receipt, which makes the paper shake. */
function press(percent) {
    const text = percent ? `${percent}% off` : "";
    if (text === stamp.textContent) return;
    const better = parseInt(text || 0) > parseInt(stamp.textContent || 0);
    stamp.textContent = text;
    if (calm || !better) return;
    stamp.animate([{ opacity: 0, transform: "scale(3.2) rotate(14deg)" }, { opacity: 1, transform: "scale(0.9)", offset: 0.6 }, { transform: "none" }], { duration: 380, easing: "ease-in" });
    paper.animate([{ transform: "none" }, { transform: "translate(-4px, 3px) rotate(-0.5deg)" }, { transform: "translate(3px, -1px) rotate(0.3deg)" }, { transform: "none" }], { duration: 220, delay: 230 });
}

/** Keeps the lines that are already there, so only new ones move in. */
function write(chosen, care) {
    const keys = care ? [...chosen, "care"] : chosen;
    const before = new Map([...receipt.children].map(row => [row, row.offsetTop]));
    for (const row of before.keys()) if (!keys.includes(row.dataset.key)) tear(row);
    keys.forEach((item, i) => {
        let row = receipt.querySelector(`[data-key="${item}"]`);
        if (!row) {
            row = line(item);
            receipt.insertBefore(row, receipt.children[i] ?? null);
        }
        const amount = order.get(item);
        const price = row.querySelector("b");
        const cost = `€${item === "care" ? care : ITEMS[item].price * amount}`;
        if (price.textContent && price.textContent !== cost) pop(price);
        price.textContent = cost;
        row.querySelector("i").textContent = `${amount}×`;
    });
    if (calm) return;
    for (const [row, top] of before) {
        if (row.isConnected && row.offsetTop !== top) row.animate([{ transform: `translateY(${top - row.offsetTop}px)` }, { transform: "none" }], { duration: 260, easing: "ease-out" });
    }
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
    for (const slot of slots) {
        const amount = order.get(slot.dataset.item) ?? 0;
        slot.classList.toggle("chosen", amount > 0);
        if (slot.dataset.item === "care") continue;
        slot.querySelector("output").textContent = amount;
        slot.querySelector(".more").disabled = amount >= MOST;
    }
    fill();
    write(chosen, care);
    chest.classList.toggle("empty", !count);
    paper.classList.toggle("empty", !count);
    if (cart) cart.textContent = count || "";
    const better = count && next ? `Add ${next.from - count === 1 ? "one more" : next.from - count} and get ${next.percent}% off.` : "";
    offer.replaceChildren();
    if (off) offer.append(Object.assign(document.createElement("b"), { textContent: `${percent}% off for ${count} projects` }), Object.assign(document.createElement("b"), { textContent: `−€${off}` }));
    if (better) offer.append(Object.assign(document.createElement("span"), { textContent: better }));
    countTo(price);
    press(percent);
    monthly.textContent = !count ? order.has("care") ? "Care needs a website, mod or plugin." : "" : care ? `after that ${order.has("website") ? "up to " : ""}€${care} a month` : "one time, no monthly costs";
    mail.textContent = count ? "Email me this order" : "Email me your idea";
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
    if (cart) pop(cart);
}

for (const slot of slots) choose(slot);
for (const cell of cells) cell.addEventListener("click", () => { if (cell.dataset.holds) put(cell.dataset.holds, -1); });
mail.addEventListener("click", () => {
    if (!calm) paper.animate([{ transform: "none" }, { transform: "translateY(-1.1rem) rotate(-1.4deg)", offset: 0.4 }, { transform: "none" }], { duration: 520, easing: "ease-in-out" });
});
for (const link of document.querySelectorAll("[data-add]")) link.addEventListener("click", () => put(link.dataset.add, 1));
craft();
