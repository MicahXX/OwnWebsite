import { BoxGeometry, EdgesGeometry, LineBasicMaterial, LineSegments, Raycaster, Vector2 } from "../../vendor/three.bundle.js?v=23";

const REACH = 420;

/** Finds the block, project screen or knight under the pointer and outlines blocks. */
export class BlockPointer {
    #raycaster = new Raycaster();
    #pointer = new Vector2();
    #world;
    #scene;

    constructor(world, scene) {
        this.#world = world;
        this.#scene = scene;
        this.outline = new LineSegments(
            new EdgesGeometry(new BoxGeometry(1.02, 1.02, 1.02)),
            new LineBasicMaterial({ color: "#ffc27a" }),
        );
        this.outline.visible = false;
        scene.scene.add(this.outline);
    }

    /**
     * @param {number} clientX
     * @param {number} clientY
     * @returns {{block: object|null, href: string|null, knight: boolean, direction: number[]}}
     */
    pick(clientX, clientY) {
        const { clientWidth, clientHeight } = this.#scene.renderer.domElement;
        this.#pointer.set((clientX / clientWidth) * 2 - 1, 1 - (clientY / clientHeight) * 2);
        this.#raycaster.setFromCamera(this.#pointer, this.#scene.camera);
        const { origin, direction } = this.#raycaster.ray;
        const block = this.#world.raycast(origin, direction, REACH);
        return {
            block,
            href: this.#scene.screens.linkAt(this.#raycaster, block?.distance),
            knight: this.#scene.knight?.isAt(this.#raycaster, block?.distance) ?? false,
            direction: direction.toArray(),
        };
    }

    /** Outlines a picked block, or hides the outline when given nothing. `lit` is lit up without an outline. */
    highlight(block, lit = null) {
        this.outline.visible = Boolean(block);
        if (block) this.outline.position.set(block.x + 0.5, block.y + 0.5, block.z + 0.5);
        this.#scene.carrySpark(block ?? lit);
    }
}
