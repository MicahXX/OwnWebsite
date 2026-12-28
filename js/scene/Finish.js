import {
    HalfFloatType, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderTarget,
} from "../../vendor/three.bundle.js?v=23";

const LEVELS = 6;

const VERTEX = /* glsl */`
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
    }`;

const SHRINK = /* glsl */`
    uniform sampler2D uImage;
    uniform vec2 uTexel;
    varying vec2 vUv;
    void main() {
        vec3 sum = texture2D(uImage, vUv).rgb * 4.0;
        sum += texture2D(uImage, vUv + uTexel * vec2(1, 1)).rgb + texture2D(uImage, vUv + uTexel * vec2(-1, 1)).rgb;
        sum += texture2D(uImage, vUv + uTexel * vec2(1, -1)).rgb + texture2D(uImage, vUv + uTexel * vec2(-1, -1)).rgb;
        gl_FragColor = vec4(min(sum / 8.0, vec3(24.0)), 1.0);
    }`;

const GROW = /* glsl */`
    uniform sampler2D uImage, uWider;
    uniform vec2 uTexel;
    varying vec2 vUv;
    void main() {
        vec3 wide = vec3(0.0);
        for (int i = 0; i < 4; i++) {
            float angle = float(i) * 1.5708;
            vec2 side = vec2(cos(angle), sin(angle));
            wide += texture2D(uWider, vUv + side * uTexel * 2.0).rgb;
            wide += texture2D(uWider, vUv + (side + side.yx * vec2(-1, 1)) * uTexel).rgb * 2.0;
        }
        gl_FragColor = vec4(mix(texture2D(uImage, vUv).rgb, wide / 12.0, 0.62), 1.0);
    }`;

const COMBINE = /* glsl */`
    uniform sampler2D uImage, uSoft;
    uniform vec2 uSize;
    uniform float uTextSide, uSeconds;
    varying vec2 vUv;

    float grain(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
    }

    void main() {
        vec3 color = texture2D(uImage, vUv).rgb;
        vec3 soft = texture2D(uSoft, vUv).rgb;
        color = mix(color, soft, 0.1) + max(soft - 0.35, 0.0) * 0.16;

        // The scenery behind the text column goes out of focus, so only the words are sharp there.
        color = mix(color, soft, smoothstep(0.49, 0.39, vUv.x) * uTextSide * 0.94);

        vec2 corner = (vUv - 0.5) * vec2(min(1.0, uSize.x / uSize.y * 0.6), 1.0);
        color *= 1.0 - smoothstep(0.32, 0.86, length(corner)) * 0.42;

        // Everything up to paper white stays as it is; only brighter light rolls off softly.
        vec3 bright = max(color - 0.62, 0.0);
        color = min(color, 0.62) + 0.38 * (1.0 - exp(-bright / 0.38));

        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        // Fine grain hides the steps in the dark gradients of the sky.
        gl_FragColor.rgb += (grain(gl_FragCoord.xy + fract(uSeconds) * 61.0) - 0.5) * 0.016;
    }`;

/** Last step of every frame: glow around lights, soft focus behind text, tone and grain. */
export class Finish {
    #renderer;
    #levels;
    #camera = new PerspectiveCamera();
    #scene = new Scene();
    #quad;
    #shrink;
    #grow;
    #combine;
    #size = new Vector2();

    /**
     * @param {import("../../vendor/three.bundle.js").WebGLRenderer} renderer
     * @param {{samples: number}} options `samples` smooths block edges
     */
    constructor(renderer, { samples }) {
        this.#renderer = renderer;
        const { extensions } = renderer;
        const type = extensions.has("EXT_color_buffer_float") || extensions.has("EXT_color_buffer_half_float") ? HalfFloatType : UnsignedByteType;
        /** The valley is drawn into this picture. */
        this.target = new WebGLRenderTarget(1, 1, { type, samples });
        const small = () => new WebGLRenderTarget(1, 1, { type, depthBuffer: false });
        this.#levels = Array.from({ length: LEVELS }, (_, i) => ({ down: small(), up: i < LEVELS - 1 ? small() : null }));

        const pass = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });
        this.#shrink = pass(SHRINK, { uImage: { value: null }, uTexel: { value: new Vector2() } });
        this.#grow = pass(GROW, { uImage: { value: null }, uWider: { value: null }, uTexel: { value: new Vector2() } });
        this.#combine = pass(COMBINE, {
            uImage: { value: null }, uSoft: { value: null }, uSize: { value: new Vector2(1, 1) }, uTextSide: { value: 0 }, uSeconds: { value: 0 },
        });
        this.#quad = new Mesh(new PlaneGeometry(2, 2), this.#shrink);
        this.#quad.frustumCulled = false;
        this.#scene.add(this.#quad);
    }

    /** Matches the pictures to the canvas; call after every change of size or resolution. */
    resize() {
        const { x, y } = this.#renderer.getDrawingBufferSize(this.#size);
        this.target.setSize(x, y);
        this.#combine.uniforms.uSize.value.set(x, y);
        this.#levels.forEach(({ down, up }, i) => {
            const width = Math.max(2, x >> (i + 1));
            const height = Math.max(2, y >> (i + 1));
            down.setSize(width, height);
            up?.setSize(width, height);
        });
    }

    /**
     * Turns the drawn picture into the final one on the canvas.
     * @param {{textSide: number, time: number, target?: WebGLRenderTarget|null}} frame `textSide` blurs the left part, 0 to 1;
     *   `target` gets the picture instead of the canvas
     */
    render({ textSide, time, target = null }) {
        let image = this.target;
        for (const { down } of this.#levels) {
            this.#shrink.uniforms.uImage.value = image.texture;
            this.#shrink.uniforms.uTexel.value.set(1 / image.width, 1 / image.height);
            this.#draw(this.#shrink, down);
            image = down;
        }
        for (let i = LEVELS - 2; i >= 0; i--) {
            const { down, up } = this.#levels[i];
            this.#grow.uniforms.uImage.value = down.texture;
            this.#grow.uniforms.uWider.value = image.texture;
            this.#grow.uniforms.uTexel.value.set(1 / image.width, 1 / image.height);
            this.#draw(this.#grow, up);
            image = up;
        }
        const { uniforms } = this.#combine;
        uniforms.uImage.value = this.target.texture;
        uniforms.uSoft.value = image.texture;
        uniforms.uTextSide.value = textSide;
        uniforms.uSeconds.value = time;
        this.#draw(this.#combine, target);
    }

    #draw(material, target) {
        this.#quad.material = material;
        this.#renderer.setRenderTarget(target);
        this.#renderer.render(this.#scene, this.#camera);
    }
}
