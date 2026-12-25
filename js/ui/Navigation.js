/** The dock: section links that also answer to the number keys, with a highlight that glides between them. */
export class Navigation {
    #dock;
    #links;
    #sections;
    #highlight = document.createElement("span");
    #active = -1;

    /**
     * @param {HTMLElement} dock
     * @param {HTMLElement[]} stops one element per camera stop
     */
    constructor(dock, stops) {
        this.#dock = dock;
        this.#links = [...dock.querySelectorAll('a[href^="#"]')];
        // Several stops can belong to one link: every project has its own stop.
        const ids = this.#links.map(link => link.hash.slice(1));
        this.#sections = stops.map(stop => ids.indexOf(stop.closest("[id]").id));
        this.#highlight.className = "dock-highlight";
        dock.prepend(this.#highlight);
        new ResizeObserver(() => this.#moveHighlight()).observe(dock);
        // Link widths change once the web font has loaded.
        document.fonts.ready.then(() => this.#moveHighlight());
    }

    go(index) {
        this.#links[index]?.click();
    }

    update(stop) {
        const active = this.#sections[stop];
        if (active === this.#active) return;
        this.#active = active;
        this.#links.forEach((link, i) => {
            if (i === active) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        });
        this.#moveHighlight();
    }

    #moveHighlight() {
        const link = this.#links[this.#active];
        if (!link) return;
        this.#highlight.style.width = `${link.offsetWidth}px`;
        this.#highlight.style.transform = `translateX(${link.offsetLeft}px)`;
        // On very narrow phones the dock scrolls sideways; keep the current link in view.
        this.#dock.scrollTo({ left: link.offsetLeft - (this.#dock.clientWidth - link.offsetWidth) / 2, behavior: "smooth" });
    }
}
