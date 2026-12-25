/** Buttons with `data-copy` put that text on the clipboard and confirm it in place. */
export function setupCopyButtons() {
    document.querySelectorAll("[data-copy]").forEach(button => {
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
    });
}
