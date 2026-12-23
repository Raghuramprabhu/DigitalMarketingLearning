# One Grain

A chess quiz ladder built on the rice-and-chessboard legend. Static files, no server.

- `game.js` rules, ladder, lifelines, side bets, Lichess login (PKCE) and Chess.com username lookup
- `src/stage.src.js` the 3D scene, bundled to `stage.js` (needs `three` and `esbuild`):
  `npx esbuild src/stage.src.js --bundle --minify --format=esm --legal-comments=eof --outfile=stage.js`
- `tales.js` eight chess legends, retold; each says how old or how true it is
- `questions.js` generated questions, with a reason for the best move (`y`) and for each wrong one (`w[].y`, line `w[].l`)
- `more.json` the same reason for every other legal move, loaded only near the free rungs

Credits: puzzles from the Lichess puzzle database (CC0); middlegames from public Lichess arena games, analysed with Stockfish 18;
piece artwork "Chessnut" by Alexis Luengas (Apache 2.0, https://github.com/LexLuengas/chessnut-pieces), recoloured and given thickness;
three.js (MIT); chess.js (BSD); Anek Latin by Ek Type (OFL).

Tale sources: Ambalappuzha temple legend; Shahnameh (Gav and Talhand, see iranicaonline.org/articles/chess); Dilaram's Mate (Murray, A History of Chess);
Han Xin and xiangqi (popular legend, disputed); bylina of Stavr Godinovich; Heimskringla (Canute and Ulf); al-Marrakushi (Ibn Ammar and Alfonso VI);
Marostica living chess (written by Mirko Vucetich and Francesco Pozza, 1923).
