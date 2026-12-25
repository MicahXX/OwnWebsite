const KEY = "valley-opening-seen";

/** Whether the rise animation already played in this tab, e.g. before a visit to the services page. */
export function wasOpeningSeen() {
    try {
        return sessionStorage.getItem(KEY) !== null;
    } catch {
        return false;
    }
}

export function rememberOpening() {
    try {
        sessionStorage.setItem(KEY, "1");
    } catch {
        // Storage can be blocked; the animation then simply plays again.
    }
}
