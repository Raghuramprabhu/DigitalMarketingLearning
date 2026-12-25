# The Kalari

A training ground where you build the session: position type, level, clock, thinking steps and length. Static files, no server; progress stays on the device.

- `pos.js` 341 positions and 36 endings to play out, from public Lichess arena games between players rated 1400-1800 there (roughly 900-1450 in Chess.com rapid). Mostly 5-minute games, some 10
- `whys.json` a reason for every wrong move
- `kalari.js` the flow. Stockfish 18 lite runs in the page for "Steer it" and "Finish it" (`../nine/mine.js`). The 3D scene is shared with `../grain/stage.js`

How positions were chosen (25 December 2026): 728 games read by Stockfish, then about 6,000 candidates checked deeper. "One strong move", "Sacrifice", "Hang on" and "Win the endgame" need one move
(at most two) clearly better than the rest. "No clear plan" and "Locked up" are level, with nothing hanging and several good moves.
Levels 1-5: a logistic model of whether the real player found the move, fitted on 1,516 such moments (kind of move, checks, recaptures, how many choices). Calm positions are graded by the share of good moves.
Sacrifices were found 37% of the time (71 cases); clear single moves overall, about 74%.
