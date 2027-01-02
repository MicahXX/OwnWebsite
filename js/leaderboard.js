/** The leaderboard of HQTiers to click through. Its ranks come from `tools/update_leaderboard.py`. */
const NAMES = {
    overall: "Global", sword: "Sword", axe: "Axe", mace: "Mace", spear_mace: "S.Mace", uhc: "UHC",
    vanilla: "Vanilla", cart: "Cart", pot: "Pot", netherite_pot: "NethPot", smp: "SMP", diamond_smp: "D.SMP",
};

const board = document.getElementById("leaderboard");
const modes = board.querySelector(".modes");
const form = board.querySelector("form");
const search = form.querySelector("input");
const list = board.querySelector(".list");
const head = list.querySelector(".head");
const rows = list.querySelector(".rows");
const profile = board.querySelector(".profile");
let data = null;
let mode = "overall";
let opened = null;

function make(tag, className, ...content) {
    const element = document.createElement(tag);
    element.className = className;
    element.append(...content);
    return element;
}

function tierLabel(tier) {
    const label = make("span", "", tier || "—");
    if (tier) label.style.color = data.colors[tier];
    return label;
}

/** The place of a player in a gamemode, or nothing if they aren't in its top 100. */
function placeIn(board, name) {
    const index = data.boards[board].findIndex(entry => entry[0] === name);
    if (index < 0) return null;
    const [, points, wins, losses] = data.boards[board][index];
    return { rank: index + 1, points, wins, losses, rate: `${(100 * wins / (wins + losses || 1)).toFixed(1)}%` };
}

function showList() {
    const global = mode === "overall";
    const wanted = search.value.trim().toLowerCase();
    head.replaceChildren(...["#", "Player", global ? "Modes" : "Tier", global ? "Points" : "TR"].map(text => make("span", "", text)));
    const found = data.boards[mode].flatMap(([name, points], index) => {
        if (!name.toLowerCase().includes(wanted)) return [];
        const tiers = data.players[name];
        const middle = global ? tiers.filter(Boolean).length : tierLabel(tiers[data.modes.indexOf(mode)]);
        const row = make("button", "row", ...[index + 1, name, middle, points].map(part => part instanceof Node ? part : make("span", "", String(part))));
        row.type = "button";
        row.dataset.rank = index + 1;
        row.addEventListener("click", () => showPlayer(name));
        return [row];
    });
    rows.replaceChildren(...found.length ? found : [make("p", "nobody", `Not in the top 100 of ${NAMES[mode]}.`)]);
    for (const button of modes.children) button.setAttribute("aria-pressed", button.dataset.board === mode);
    board.classList.remove("open");
}

function showPlayer(name) {
    opened = name;
    const tiers = data.players[name];
    const global = placeIn("overall", name);
    const facts = global ? [["Global", `#${global.rank}`], ["Record", `${global.wins}W ${global.losses}L`], ["Win rate", global.rate]] : [];
    profile.querySelector("h3").textContent = name;
    profile.querySelector("dl").replaceChildren(...facts.map(([label, value]) => make("div", "", make("dt", "", label), make("dd", "", value))));
    const played = data.modes.map((key, i) => ({ key, tier: tiers[i], place: placeIn(key, name) })).filter(({ tier }) => tier);
    played.sort((a, b) => (a.place?.rank ?? 101) - (b.place?.rank ?? 101));
    profile.querySelector("tbody").replaceChildren(...played.map(({ key, tier, place }) => {
        const cells = [NAMES[key], tierLabel(tier), place?.points ?? "—", place ? `#${place.rank}` : "—", place ? `${place.wins} / ${place.losses}` : "—", place?.rate ?? "—"];
        return make("tr", "", ...cells.map(cell => make("td", "", cell)));
    }));
    board.classList.add("open");
    profile.querySelector(".scroll").scrollTop = 0;
    profile.querySelector("button").focus({ preventScroll: true });
}

for (const [key, label] of Object.entries(NAMES)) {
    const button = make("button", "stone", label);
    button.type = "button";
    button.dataset.board = key;
    button.addEventListener("click", () => {
        mode = key;
        showList();
        rows.scrollTop = 0;
    });
    modes.append(button);
}

search.addEventListener("input", showList);
form.addEventListener("submit", event => {
    event.preventDefault();
    showList();
    if (search.value.trim()) rows.querySelector(".row")?.click();
});
form.querySelector("[type=button]").addEventListener("click", () => {
    const names = Object.keys(data.players);
    showPlayer(names[Math.floor(Math.random() * names.length)]);
});
profile.querySelector("button").addEventListener("click", () => {
    showList();
    [...rows.children].find(row => row.children[1]?.textContent === opened)?.focus({ preventScroll: true });
});

/** The list only takes the scroll wheel once the mouse was moved over it, so scrolling past it never gets stuck. */
board.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse" && (event.movementX || event.movementY)) board.classList.add("using");
});
board.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") board.classList.remove("using"); });
document.addEventListener("click", event => board.classList.toggle("using", board.contains(event.target)));

/** Until the ranks are there, and if they can't be loaded, the card shows a picture of the leaderboard. */
new IntersectionObserver(async ([{ isIntersecting }], observer) => {
    if (!isIntersecting) return;
    observer.disconnect();
    const answer = await fetch("data/leaderboard.json", { cache: "no-cache" }).catch(() => null);
    if (!answer?.ok) return;
    data = await answer.json();
    const day = new Date(`${data.date}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    board.querySelector(".tip").textContent = `Top 100, ${day}. Click a player for stats`;
    showList();
    board.classList.add("ready");
}, { rootMargin: "600px" }).observe(board);
