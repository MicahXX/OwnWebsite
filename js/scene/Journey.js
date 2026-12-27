import { MathUtils } from "../../vendor/three.bundle.js?v=20";
import { blendState, cloneState } from "./blendState.js?v=20";
import { createMood } from "./moods.js?v=20";

const SCREEN_COUNT = 4;
/** Extra distance halfway between two neighbouring stops, so passing scenery has room. */
const SCROLL_ARC = 14;
/** Window heights between which `lift` sets in: none at the first, all of it at the second. */
const LIFT_HEIGHTS = [880, 620];
/** Share of its size that a fully lifted subject keeps. */
const LIFTED_SIZE = 0.78;

const easeInOut = t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/**
 * Works out where the camera, cable car and light are at any moment. Scrolling blends
 * neighbouring stops; {@link Journey.depart} adds a direct flight on top, from wherever
 * the camera is right now to wherever the page has jumped to.
 *
 * State shape: `{ camera: {target, yaw, pitch, distance, anchorX, anchorY}, ride, screens, mood }`
 */
export class Journey {
    #stops;
    #states = [];
    #live;
    #flight = null;

    /** @param {import("./stops.js").Stop[]} stops in page order */
    constructor(stops) {
        this.#stops = stops;
        this.resize(1.6, 42);
        this.#live = cloneState(this.#states[0]);
        this.state = cloneState(this.#states[0]);
    }

    /**
     * Recomputes the framing of every stop for a viewport.
     * @param {number} aspect width divided by height
     * @param {number} fov vertical field of view in degrees
     * @param {number} [height] in CSS pixels
     */
    resize(aspect, fov, height = Infinity) {
        const halfWidth = Math.tan(MathUtils.degToRad(fov / 2)) * aspect;
        this.#states = this.#stops.map(stop => {
            const framing = aspect < 0.95 ? stop.tall : stop.wide;
            const low = height < (aspect < 0.95 ? 700 : 520);
            const { fill, anchor } = low ? { ...framing, ...framing.low } : framing;
            const short = low || !framing.lift ? 0 : MathUtils.clamp((LIFT_HEIGHTS[0] - height) / (LIFT_HEIGHTS[0] - LIFT_HEIGHTS[1]), 0, 1);
            return {
                camera: {
                    target: stop.target.clone(), yaw: stop.yaw, pitch: stop.pitch,
                    distance: stop.span / (fill * MathUtils.lerp(1, LIFTED_SIZE, short)) / (2 * halfWidth), anchorX: anchor[0], anchorY: anchor[1] + short * (framing.lift ?? 0),
                },
                ride: stop.ride,
                screens: Object.fromEntries(Array.from({ length: SCREEN_COUNT }, (_, i) => [i, stop.screen === i ? 1 : 0])),
                mood: createMood(stop.mood ?? "night"),
            };
        });
    }

    /** Starts a flight from the current view to a stop. Returns its duration in seconds. */
    depart(position) {
        const from = cloneState(this.state);
        const to = this.#states[Math.round(position)];
        const way = from.camera.target.distanceTo(to.camera.target);
        this.#flight = {
            from, time: 0,
            duration: 1.25 + Math.min(1.15, way / 110),
            lift: 12 + Math.min(48, way * 0.4),
        };
        return this.#flight.duration;
    }

    /** Glides into the first stop from further out; used when a page opens without the rise animation. */
    arrive() {
        const from = cloneState(this.state);
        from.camera.distance += 55;
        from.camera.pitch += 14;
        from.camera.yaw -= 24;
        this.#flight = { from, time: 0, duration: 2.2, lift: 0 };
    }

    /**
     * @param {number} position scroll position in stops, e.g. 1.5 is halfway between stop 1 and 2
     * @param {number} dt seconds
     */
    update(position, dt) {
        const index = Math.max(0, Math.min(this.#states.length - 2, Math.floor(position)));
        const f = position - index;
        blendState(this.#live, this.#states[index], this.#states[index + 1], f);
        this.#live.camera.distance += Math.sin(Math.PI * f) * SCROLL_ARC;
        if (!this.#flight) return blendState(this.state, this.#live, this.#live, 1);

        const flight = this.#flight;
        flight.time += dt;
        const t = Math.min(1, flight.time / flight.duration);
        const eased = easeInOut(t);
        blendState(this.state, flight.from, this.#live, eased);
        // Up and over: the camera backs off and looks down on the valley mid-flight.
        const arc = Math.sin(Math.PI * eased);
        this.state.camera.distance += arc * flight.lift;
        this.state.camera.pitch += arc * 13;
        if (t === 1) this.#flight = null;
        return this.state;
    }
}
