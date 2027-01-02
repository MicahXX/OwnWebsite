import { calm } from "./loop.js?v=28";

/** Seconds a picture stays before the next one fades in by itself. */
const SCENE_SECONDS = 7;
/** Seconds until the downloads are asked for again while somebody looks at the page. */
const REFRESH_SECONDS = 60;

/** Parts with `data-in` move into place once, when they come on screen. Big numbers with `data-count` count up. */
if (!calm) {
    document.documentElement.classList.add("moving");
    const arrivals = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) continue;
            arrivals.unobserve(target);
            target.classList.add("seen");
            if ("count" in target.dataset) countUp(target);
        }
    }, { threshold: 0.2 });
    for (const part of document.querySelectorAll("[data-in], [data-count], .deck")) {
        [...part.children].forEach((child, i) => child.style.setProperty("--i", i));
        arrivals.observe(part);
    }
}

function countUp(number, from = 0) {
    const end = Number(number.textContent.replace(",", ""));
    const start = performance.now();
    const step = now => {
        const t = Math.min(1, Math.max(0, now - start) / 1500);
        number.textContent = Math.round(from + (end - from) * (1 - (1 - t) ** 4)).toLocaleString("en-US");
        if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

/**
 * Real download numbers from Modrinth and CurseForge. CurseForge has no open API, CFWidget passes its number on.
 * The number in the page stays when one of them doesn't answer.
 */
async function load(url) {
    const answer = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
    return answer.json();
}

async function refresh(number) {
    const { modrinth, curseforge } = number.dataset;
    const [mod, widget] = await Promise.all([
        load(`https://api.modrinth.com/v2/project/${modrinth}`),
        load(`https://api.cfwidget.com/${curseforge}`),
    ]);
    change(number, mod.downloads + widget.downloads.total);
}

/** Shows a new number and counts to it if somebody has already seen the old one. */
function change(number, now) {
    const before = Number(number.textContent.replace(",", ""));
    if (!(now > 0) || now === before) return;
    number.textContent = now.toLocaleString("en-US");
    if (number.classList.contains("seen")) countUp(number, before);
}

for (const number of document.querySelectorAll("[data-modrinth]")) {
    const again = () => { if (!document.hidden) refresh(number).catch(() => {}); };
    again();
    setInterval(again, REFRESH_SECONDS * 1000);
    document.addEventListener("visibilitychange", again);
}

/** How many people are on the Discord servers of the teams, asked for once somebody gets close to the list. */
const people = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        people.unobserve(target);
        load(`https://discord.com/api/v10/invites/${target.dataset.discord}?with_counts=true`).then(server => {
            change(target.querySelector("b"), server.approximate_presence_count);
            if (server.approximate_member_count > 0) target.querySelector("small").textContent = `${server.approximate_member_count.toLocaleString("en-US")} members on Discord`;
        }).catch(() => {});
    }
}, { rootMargin: "400px" });
for (const line of document.querySelectorAll("[data-discord]")) people.observe(line);

/** Stacks of pictures: the one that is clicked comes to the front. */
for (const deck of document.querySelectorAll(".deck")) {
    const cards = [...deck.firstElementChild.children];
    const caption = deck.querySelector("figcaption [aria-live]") ?? deck.querySelector("figcaption");
    let front = 0;
    const show = index => {
        front = index % cards.length;
        cards.forEach((card, i) => {
            const place = (i - front + cards.length) % cards.length;
            card.dataset.place = place;
            if (card.matches("button")) card.setAttribute("aria-pressed", place === 0);
            else card.querySelector(".ranks").inert = place > 0;
        });
        caption.textContent = cards[front].querySelector("img").alt;
    };
    cards.forEach((card, i) => card.addEventListener("click", () => {
        if (i !== front) show(i);
        else if (card.matches("button")) show(i + 1);
    }));
    deck.querySelector("[data-next]")?.addEventListener("click", () => show(front + 1));
    show(0);
}

/** Pictures that fade into each other. With `data-auto` they change by themselves until somebody picks one. */
for (const world of document.querySelectorAll(".scenes")) {
    const pictures = [...world.querySelectorAll(".scene")];
    const buttons = [...world.querySelectorAll("[role=group] button")];
    let shown = 0;
    let onScreen = false;
    const show = index => {
        shown = index;
        pictures.forEach((picture, i) => picture.classList.toggle("shown", i === index));
        buttons.forEach((button, i) => button.setAttribute("aria-pressed", i === index));
    };
    const timer = calm || !("auto" in world.dataset) ? 0 : setInterval(() => { if (onScreen) show((shown + 1) % pictures.length); }, SCENE_SECONDS * 1000);
    new IntersectionObserver(([{ isIntersecting }]) => { onScreen = isIntersecting; }, { threshold: 0.3 }).observe(world);
    buttons.forEach((button, i) => button.addEventListener("click", () => {
        clearInterval(timer);
        show(i);
    }));
}

/** Buttons with `data-copy` put that text on the clipboard and confirm it in place. */
for (const button of document.querySelectorAll("[data-copy]")) {
    const label = button.textContent;
    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(button.dataset.copy);
            button.textContent = "Copied";
        } catch {
            button.textContent = button.dataset.copy;
        }
        setTimeout(() => { button.textContent = label; }, 1800);
    });
}

/** How far down the page is, as a bar at the top. */
const progress = document.createElement("div");
progress.className = "progress";
progress.setAttribute("aria-hidden", "true");
progress.append(document.createElement("i"));
document.body.append(progress);

function measure() {
    const { scrollHeight, clientHeight } = document.documentElement;
    progress.firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, scrollY / (scrollHeight - clientHeight)))})`;
}
addEventListener("scroll", measure, { passive: true });
new ResizeObserver(measure).observe(document.body);

/** The page takes on the colour of the section in the middle of the screen, the dock and the bar its accent. */
const dock = document.querySelector(".dock");
const middle = { rootMargin: "-50% 0px -49.9% 0px" };
const tints = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        document.body.style.backgroundColor = target.dataset.tint;
        const accent = getComputedStyle(target).getPropertyValue("--glow");
        for (const part of [dock, progress]) part.style.setProperty("--glow", accent);
    }
}, middle);
for (const section of document.querySelectorAll("[data-tint]")) tints.observe(section);

/** The dock: a highlight glides to the section on screen, and the number keys jump. */
const links = [...dock.querySelectorAll("a")];
const highlight = document.createElement("span");
highlight.className = "dock-highlight";
dock.prepend(highlight);

function mark(link) {
    for (const other of links) other.removeAttribute("aria-current");
    link?.setAttribute("aria-current", "location");
    highlight.style.opacity = link ? 1 : 0;
    if (!link) return;
    highlight.style.width = `${link.offsetWidth}px`;
    highlight.style.transform = `translateX(${link.offsetLeft}px)`;
}

const linkFor = section => links.find(({ hash }) => hash === `#${section.id}`);
let onScreen = null;
let travel = 0;
const marker = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) onScreen = linkFor(target);
    if (!travel) mark(onScreen);
}, middle);
for (const section of document.querySelectorAll("main > [id]")) marker.observe(section);

/** Glides to a section. The highlight goes there at once instead of stopping at everything on the way. */
function goTo(section) {
    // The empty space at the top of a section stays out of view, except for a small rest.
    const first = section.matches("div") ? section.firstElementChild : section;
    const space = first.matches(".hero, .nox") ? 0 : Math.max(0, parseFloat(getComputedStyle(first).paddingTop) - innerHeight * 0.1);
    const goal = () => scrollY + section.getBoundingClientRect().top + space;
    const from = scrollY;
    const start = performance.now();
    const duration = calm ? 0 : Math.min(1100, 450 + Math.abs(goal() - from) * 0.09);
    mark(linkFor(section) ?? null);
    cancelAnimationFrame(travel);
    const step = now => {
        const t = duration ? Math.min(1, Math.max(0, now - start) / duration) : 1;
        scrollTo(0, from + (goal() - from) * (t < 0.5 ? 8 * t ** 4 : 1 - (2 - 2 * t) ** 4 / 2));
        travel = t < 1 ? requestAnimationFrame(step) : 0;
    };
    travel = requestAnimationFrame(step);
}

/** Whoever scrolls during the glide takes over right away. */
function stop() {
    if (!travel) return;
    cancelAnimationFrame(travel);
    travel = 0;
    mark(onScreen);
}
addEventListener("wheel", stop, { passive: true });
addEventListener("touchstart", stop, { passive: true });

for (const link of document.querySelectorAll('a[href^="#"]:not(.skip)')) {
    link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        const section = document.querySelector(link.hash);
        if (location.hash !== link.hash) history.pushState(null, "", link.hash);
        goTo(section);
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
    });
}

const remeasure = () => mark(links.find(link => link.hasAttribute("aria-current")));
new ResizeObserver(remeasure).observe(dock);
document.fonts.ready.then(remeasure);

addEventListener("keydown", event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.target.closest("input, textarea")) return;
    links[Number(event.key) - 1]?.click();
});
