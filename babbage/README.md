# Walk into Babbage's engine

A 3D film of Charles Babbage's Analytical Engine that hands over the controls. Static files, no server.

- `index.html`, `engine.css` the page; `engine.js` is the bundle built from `src/`
- `src/world.js` the workshop and the engine, `src/film.js` the script, camera and machine simulation, `src/stage.js` light and lens, `src/art.js` engraved and printed artwork, `src/parts.js` gears and racks, `src/sound.js` sounds
- `src/make_textures.py` generates every surface texture in `tex/`

Rebuild from this folder: `npm i three@0.188 n8ao postprocessing esbuild --legacy-peer-deps && npx esbuild src/film.js --bundle --minify --format=esm --legal-comments=eof --outfile=engine.js`
(then raise `?v=` in `index.html`). `?ch=6` opens scene 7 directly. `?q=lo` or `?q=hi` forces the picture quality.

Credits: three.js (MIT), N8AO (CC0), Besley typeface (OFL), daylight reflections from Poly Haven via @pmndrs/assets (CC0). Textures and models are original.
