import { Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader } from "../../vendor/three.bundle.js?v=16";
import { SCREENS } from "../world/layout.js?v=16";

/** Remaining brightness of a screen that is switched off. */
const OFF = 0.015;


/** Project pictures on the mountainside. A screen lights up only while the ride is near it. */
export class ProjectScreens {
    constructor(terrain, maxAnisotropy) {
        this.object = new Group();
        const loader = new TextureLoader();
        SCREENS.forEach(({ x, z, width, height, image, href }, i) => {
            const material = new MeshBasicMaterial({ color: "#1b2333", fog: false });
            const picture = new Mesh(new PlaneGeometry(width, height), material);
            picture.position.set(x, terrain.sites.screens[i] + 3 + height / 2, z + 1.06);
            picture.userData.href = href;
            loader.load(image, texture => {
                texture.colorSpace = SRGBColorSpace;
                texture.anisotropy = maxAnisotropy;
                material.map = texture;
                picture.userData.loaded = true;
                material.needsUpdate = true;
            });
            this.object.add(picture);
        });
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
