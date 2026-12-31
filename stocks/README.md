# A Slice of the Shop

The basics of the stock market as a 3D wooden toy town you walk through as a doll. Each idea is something you tap or drag in the world. Five places, a quick check after each, and a 12-question quiz over the whole town. Static files, no server.

- `index.html`, `town.css` the page and its notes; `town.js` is the bundle built from `src/`
- `src/chapters.js` the script: every scene, what can be touched in it, and every question. Start here to add or change a lesson
- `src/money.js` fees, tax and odds. Rates were checked on 31 Dec 2026, so recheck them when rules change
- `src/town.js` the town, `src/stage.js` light, sea and camera, `src/props.js` things you pick up, townsfolk and walking routes, `src/touch.js` taps, drags, signs and speech bubbles, `src/kit.js` dolls, houses and animation, `src/main.js` walking, steps, quiz and progress, `src/sound.js` sounds

Rebuild from this folder: `npm i three@0.180 n8ao postprocessing esbuild --legacy-peer-deps && npx esbuild src/main.js --bundle --minify --format=esm --legal-comments=eof --outfile=town.js`
(then raise `?v=` in `index.html`, and don't commit `node_modules`). `?at=3.4` opens chapter 3, step 4; `?at=0.2` starts on foot, heading for chapter 3. `?q=lo` or `?q=hi` forces the picture quality.

Credits: three.js (MIT), N8AO (CC0), Baloo 2 and Anek Latin by Ek Type (OFL). All models are original.
