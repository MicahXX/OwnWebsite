/**
 * Decides where a visit starts. Phones reload tabs on their own and address bars suggest
 * old section links, which would drop visitors into the middle of the page. So a visit starts
 * at the top, unless a link on another page led to a section or the visitor went back.
 */
export function startPosition() {
    const [visit] = performance.getEntriesByType("navigation");
    if (visit?.type === "back_forward") return;
    if (visit?.type !== "reload" && location.hash && document.referrer) return;
    history.scrollRestoration = "manual";
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    const toTop = () => scrollTo({ top: 0, behavior: "instant" });
    toTop();
    // Once everything has settled, the browser may remember positions again for the way back from other pages.
    const release = () => setTimeout(() => {
        toTop();
        history.scrollRestoration = "auto";
    });
    if (document.readyState === "complete") release();
    else addEventListener("load", release, { once: true });
}
