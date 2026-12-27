<div align="center">

<p>
  <img src="docs/banner.webp" alt="A desk at night: a warm lamp, a laptop showing a card game, four game cases, a corkboard of projects tied with red yarn, and a black cat" width="100%" />
</p>

### **Turn on the light. Pick something up. Pet the cat.**

**Night desk: my portfolio as a 3D room you can click through, right in the browser**

</div>

<p align="center">
  <img src="https://img.shields.io/badge/three.js-r186-111111?style=flat&logo=threedotjs&logoColor=white" alt="three.js r186">
  <img src="https://img.shields.io/badge/runtime-plain%20JavaScript-f7df1e?style=flat&logo=javascript&logoColor=black" alt="Plain JavaScript">
  <img src="https://img.shields.io/badge/build%20step-none-c8261c?style=flat" alt="No build step">
  <img src="https://img.shields.io/badge/phone-ready-3ddc84?style=flat" alt="Works on phones">
</p>

<p align="center">
  <a href="https://aaron-devx.github.io/night-desk/"><strong>Open it</strong></a> ·
  <a href="#whats-on-the-desk">On the desk</a> ·
  <a href="#getting-around">Controls</a> ·
  <a href="#run-it">Run locally</a> ·
  <a href="#change-it">Change it</a> ·
  <a href="#how-its-made">How it's made</a> ·
  <a href="#checks">Checks</a>
</p>

---

<p align="center">
  <img src="docs/demo.webp" alt="The lamp flickers on, the cat walks to its yarn, a game case comes off the shelf and the game plays on the laptop" width="900" />
</p>

## What's on the desk

| Thing | What it opens |
|-------|---------------|
| Game cases and laptop | [Twenty-One](https://github.com/aaron-devx/twenty-one), [HexFront](https://github.com/aaron-devx/hexfront), [Horizons](https://github.com/aaron-devx/horizons) and [Paw Shrine](https://github.com/aaron-devx/paw-shrine). The laptop plays footage from each game |
| Corkboard | Tools and automations: Gate-MCP, KursoKo, ERD Visualizer, Telic, DeepSight, Specter, Nocturnette, and an index card with 19 more |
| Notebook | Who I am and where I work |
| Phone | Ways to reach me. It shows your real time |
| Lamp, mug, yarn, cat | They all answer a click. The cat follows your pointer, chases the yarn, naps when it's bored, and leaves if you pet it too much |

Prefer a normal page? **Classic view** goes to [aaronmecate.me](https://aaronmecate.me/).

## Getting around

| Action | Computer | Phone |
|--------|----------|-------|
| Open something | Click it, or use the bar at the bottom | Tap it, or use the bar at the bottom |
| Next or previous | `→` `←` or the buttons | Swipe the sheet left or right |
| Read more | Scroll | Pull the sheet up |
| Put it back | `Esc` | Flick the sheet down |
| Look around | Move the pointer | Swipe the desk |
| Throw the yarn | Drag and let go | Drag and let go |

<p align="center">
  <img src="docs/phone.webp" alt="Three phone screens: the desk, Horizons playing on the laptop, and the notebook" width="760" />
</p>

## Run it

There is nothing to build. Any file server works, for example:

```bash
git clone https://github.com/aaron-devx/night-desk.git
cd night-desk
python3 -m http.server 4173
```

Then open `http://localhost:4173`. Opening `index.html` straight from the folder does not work, because browsers block modules there.

## Change it

- **Words and links:** everything is in [`js/content.js`](js/content.js).
- **Covers, cards, notebook pages, phone screen:** edit [`tools/print/sheet.html`](tools/print/sheet.html), a normal web page, then run `npm install`, `npx playwright install chromium` and `npm run art`.
- **Wood, cork, wall, city lights:** `python3 tools/textures.py assets` paints them again (needs numpy, scipy and Pillow).
- **The cat's shape:** `python3 tools/catmesh.py assets/cat.json` (also needs scikit-image).

## How it's made

- **The room** is built in code from simple shapes. The only model file is the cat.
- **The cat** is one smooth skin over a skeleton, with fur drawn as thin layers of hair. It has no recorded animation: walking, sitting, stretching and batting are worked out as it goes.
- **The yarn** is a real thread. It runs from the corkboard down to the ball and gets pulled around the laptop.
- **The sound** is made in the browser with Web Audio, both the music and the purr. There are no audio files.
- **Sharpness adapts.** It draws at full resolution, and only steps down if a device can't keep up. Phones get smaller pictures and films, about 5 MB before the lamp goes on.
- **It works without 3D too.** If WebGL isn't available, the same content shows as a plain page. With reduced motion turned on, the camera cuts instead of flying and the films stay still.

```text
index.html        the page around the 3D view
css/site.css      buttons, page panel, phone sheet
js/content.js     every word and link
js/main.js        panel, links, swipes, sound button
js/stage.js       camera, light, picking, the frame loop
js/desk.js        the room and everything on the desk
js/cat.js         the cat's skin, fur and poses
js/brain.js       what the cat decides to do
js/yarn.js        the ball and the thread
js/sound.js       music and sound effects
lib/three.js      the parts of three.js the site uses
assets/           pictures and films, with phone sizes in assets/s
tools/            what paints and prints the pictures
tests/            the checks
```

## Checks

```bash
npm install
npx playwright install chromium
npm test
```

This opens the site as a computer and as a phone, then clicks, taps and swipes through it: the lamp, each kind of object, the cat, next and previous, the back button, and the sheet gestures. It also checks text size, tap size and sideways scrolling.

## Credits

[three.js](https://threejs.org/) is MIT licensed. The lettering uses Instrument Serif, Inter, Nanum Pen Script, Barlow Condensed and Baloo 2 from Google Fonts. Game art comes from my own games, with some of it enlarged using [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN).
