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
Plain HTML, CSS and a little JavaScript. No build step, no libraries.

Run it from any web server, for example `python -m http.server` in this folder.

| File | Content |
|---|---|
| `index.html` | Portfolio: projects, experience, about, tools, contact |
| `hire.html` | Services, prices, reviews, contact |
| `css/site.css` | The look of every page. Colours and sizes are at the top |
| `js/site.js` | Dock, progress bar, scrolling to a section, picture stacks, copy buttons, parts that move in, live HQTiers downloads, people on the Discord servers |
| `js/moon.js` | The moon made of blocks, which can turn into other shapes |
| `js/hire.js` | Services page: the heading and its shapes |
| `js/order.js` | Services page: crafting table, receipt and email |
| `js/items.js` | Prices, discounts and pixel pictures. Prices and discounts are also written in `hire.html` |
| `js/leaderboard.js` | The leaderboard of HQTiers to click through |
| `data/leaderboard.json` | Its ranks. A GitHub workflow runs `tools/update_leaderboard.py` every morning and pushes new ones, so run `git pull` before you change something |
| `js/embers.js` | Glowing ash in the picture of Nox Aeterna |
| `js/crosshair.js` | Crosshair editor and the enemy of Sweaty |
| `js/bots.js` | The small server of Better StressBots |
| `js/loop.js` | Draws a canvas only while it is on screen |
| `img` | Most project pictures are 1280x698 |
| `nox-aeterna` | The finished game, built from its own repository |

After changing a script or the stylesheet, run `python tools/set_version.py <new number>`, so browsers do not mix old and new files.

##  Links
- [micahcode](https://micahcode.com)
- [GitHub](https://github.com/MicahXX)

