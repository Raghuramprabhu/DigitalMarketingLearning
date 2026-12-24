# Nine Questions

A middlegame and endgame trainer. Nine questions to ask at the board, each worked out on a real game and a true story, then practised. Static files, no server.

- `lessons.js` the nine lessons. Every position comes from the real game score; every judged move was checked with Stockfish 18
- `drills.js` 200 practice positions; `whys.json` a reason for every wrong first move
- `mine.js` reads your last five Chess.com rapid games (or a pasted PGN) with Stockfish in the browser and finds the turning points
- `nine.js` the flow. The 3D scene is shared with `../grain/stage.js`

Why these nine (24 December 2026): 221 public Lichess arena games, 442 player-games, two groups rated about 1450-1650 and 1850-2060 on Lichess, which is roughly
1100 and 1700 in Chess.com rapid by NoseKnowsAll's 2024 converter. Big mistake = 20 points or more of winning chances. Per 100 moves: middlegame 4.5 vs 2.5, endgame 3.0 vs 3.1.
Among pieces left hanging by the lower group, the threat already existed before the move 84% of the time. Winning positions converted: 70% vs 80%. Mostly blitz games, with some rapid.

Story sources: Petrosian-Bronstein 1956 (Mark Rubery, Cape Times); Capablanca-Thomas 1919 (Edward Winter, chesshistory.com); Capablanca-Marshall 1918 (Winter; chess.com);
Winter-Capablanca 1919 (serverchess.com, chessisrael.blogspot.com); Reshevsky-Petrosian 1953 (chessbase.com); Spassky-Fischer 1972 (chessbase.com, chess.com);
Capablanca-Tartakower 1924 (chessbase.com); Cohn-Rubinstein 1909 (lichess.org, The Spectator); Anand-Carlsen 2013 (theweekinchess.com, chessbase.com).
