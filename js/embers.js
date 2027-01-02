import { loop } from "./loop.js?v=28";

/** Glowing ash that rises through the picture of Nox Aeterna. */
const canvas = document.getElementById("embers");
let width = 0;
let height = 0;
let embers = [];

const ember = anywhere => ({
    x: Math.random() * width, y: anywhere ? Math.random() * height : height + 10,
    size: 1 + Math.random() * 2.4, rise: 25 + Math.random() * 60, sway: Math.random() * 7, heat: 0.35 + Math.random() * 0.65,
});

loop(canvas, {
    resize(w, h) {
        width = w;
        height = h;
        embers = Array.from({ length: Math.min(90, Math.round(w / 14)) }, () => ember(true));
    },
    draw(context, dt, time) {
        context.globalCompositeOperation = "lighter";
        embers.forEach((spark, i) => {
            spark.y -= spark.rise * dt;
            spark.x += Math.sin(time * 1.3 + spark.sway) * 14 * dt;
            if (spark.y < -10) embers[i] = ember(false);
            const flicker = spark.heat * (0.7 + 0.3 * Math.sin(time * 7 + spark.sway * 9)) * Math.min(1, spark.y / (height * 0.35));
            context.fillStyle = `rgb(255 140 50 / ${Math.max(0, flicker * 0.16)})`;
            context.beginPath();
            context.arc(spark.x, spark.y, spark.size * 4, 0, 7);
            context.fill();
            context.fillStyle = `rgb(255 205 130 / ${Math.max(0, flicker)})`;
            context.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
        });
        context.globalCompositeOperation = "source-over";
    },
});
