/**
 * Switches to the page without 3D and says why, so visitors know that something is missing.
 * @param {unknown} error
 */
export function showFlatPage(error) {
    const root = document.documentElement;
    root.classList.remove("valley-ready", "flying");
    root.classList.add("flat");
    document.querySelector(".no-valley")?.remove();
    const note = document.createElement("div");
    note.className = "no-valley";
    note.setAttribute("role", "status");
    const text = document.createElement("p");
    text.textContent = "The 3D mountain could not start in this browser. Allowing this site in your ad blocker or restarting the browser may help.";
    const reason = document.createElement("small");
    reason.textContent = `Reason: ${error instanceof Error ? error.message : error}`;
    note.append(text, reason);
    document.body.append(note);
}
