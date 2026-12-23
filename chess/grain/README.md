# One Grain

A chess quiz ladder built on the rice-and-chessboard legend. Static files, no server.

- `game.js` rules, ladder, lifelines, side bets, Lichess login (PKCE) and Chess.com username lookup
- `src/stage.src.js` the 3D scene, bundled to `stage.js` (needs `three` and `esbuild`):
  `npx esbuild src/stage.src.js --bundle --minify --format=esm --legal-comments=eof --outfile=stage.js`
- `questions.js` generated questions

Credits: puzzles from the Lichess puzzle database (CC0); middlegames from public Lichess arena games, analysed with Stockfish 18;
piece artwork "Chessnut" by Alexis Luengas (Apache 2.0, https://github.com/LexLuengas/chessnut-pieces), recoloured and given thickness;
three.js (MIT); chess.js (BSD); Anek Latin by Ek Type (OFL).
