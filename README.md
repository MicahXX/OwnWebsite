<h1>
    micahcode.com 🌐 
</h1>

[![Website](https://img.shields.io/badge/Website-micahcode.com-blue?style=for-the-badge)](https://micahcode.com)
<img src="https://img.shields.io/github/followers/MicahXX?style=for-the-badge" alt="Followers Badge"/>
<img src="https://img.shields.io/github/stars/MicahXX/OwnWebsite?style=for-the-badge" alt="Stars Badge"/>

##  About
This is the repository for [**micahcode.com**](https://micahcode.com),  
my personal website where I share a bit about me and what I’m working on.

##  How it works
A block-built Alpine valley in three.js that you ride through by cable car. Static files, no build step.

Run it from any web server, for example `python -m http.server` in this folder. Opening `index.html` directly does not work, because browsers block JavaScript modules on `file://`.

| Folder | Content |
|---|---|
| `js/world` | Terrain, buildings, block storage, lamp light, chunk geometry. No rendering. |
| `js/scene` | Everything drawn with three.js: sky, lake, cable car, mist, camera flights, summit beacon, lightning, debris, and the finishing pass (glow, soft focus behind text) |
| `js/ui` | Scroll handling, dock, pointer input |
| `vendor` | three.js 0.188.0 with Reflector, bundled into one file. Only the names in its last line can be imported |

After changing a script or stylesheet, run `python tools/set_version.py <new number>`, so browsers do not mix old and new files.

Ad blockers block scripts by name. Avoid file names that sound like ads, tracking or page effects, such as `beacon.js`, `analytics.js` or `snowfall.js`; one blocked file stops the whole 3D scene.

Common changes:

- Text: `index.html` (portfolio) and `hire.html` (services, prices, reviews, contact)
- Project screens (position, picture, link): `SCREENS` in `js/world/layout.js`
- Camera at each section: `js/scene/stops.js`
- Block colours: `js/world/blocks.js`
- Light, sky, mist, moon and sun: `js/scene/moods.js`. The portfolio runs through one night: moonlight at the lake, sunrise at the summit
- Glow, blur behind text, grain: `js/scene/Finish.js`
- Text and background colours: the top of `css/base.css`
- The knight on the name: his blocks in `js/world/knight.js`, his movement in `js/scene/Knight.js`, the window size he needs in `js/main.js` (`laptop`)
- Flight when a dock link is used: `depart` in `js/scene/Journey.js`

Both pages share the same valley. Each section names its camera stop with `data-stop="name"`; the names are the keys in `stops.js`, and a stop picks its light with `mood`.

##  Links
- [micahcode](https://micahcode.com)
- [GitHub](https://github.com/MicahXX)

