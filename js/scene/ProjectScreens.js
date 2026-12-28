import { Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader } from "../../vendor/three.bundle.js?v=23";
import { SCREENS } from "../world/layout.js?v=23";

/** Remaining brightness of a screen nobody is watching; the picture stays recognisable. */
const OFF = 0.11;

/** Project pictures on the mountainside. A screen lights up only while the ride is near it. */
export class ProjectScreens {
    constructor(terrain, maxAnisotropy) {
        this.object = new Group();
        const loader = new TextureLoader();
        const loads = SCREENS.map(({ x, z, width, height, image, href }, i) => {
            const material = new MeshBasicMaterial({ color: "#1b2333", fog: false });
            const picture = new Mesh(new PlaneGeometry(width, height), material);
            picture.position.set(x, terrain.sites.screens[i] + 3 + height / 2, z + 1.06);
            picture.userData.href = href;
            this.object.add(picture);
            return loader.loadAsync(image).then(texture => {
                texture.colorSpace = SRGBColorSpace;
                texture.anisotropy = maxAnisotropy;
                material.map = texture;
                picture.userData.loaded = true;
                material.needsUpdate = true;
            });
        });
        /** Settles when every picture has arrived or failed; a missing one just stays dark. */
        this.ready = Promise.allSettled(loads);
        this.object.visible = false;
    }

    /** @param {Record<number, number>} lit how much each screen is switched on, 0 to 1 */
    update(lit) {
        this.object.children.forEach((picture, i) => {
            if (!picture.userData.loaded) return;
            picture.material.color.setScalar(MathUtils.lerp(OFF, 1, MathUtils.smoothstep(lit[i], 0.35, 1)));
        });
    }

    /** Link behind the first picture hit by the ray, unless a block is in front of it. */
    linkAt(raycaster, blockDistance = Infinity) {
        if (!this.object.visible) return null;
        const [hit] = raycaster.intersectObjects(this.object.children);
        return hit && hit.distance < blockDistance + 0.2 ? hit.object.userData.href : null;
    }
}
