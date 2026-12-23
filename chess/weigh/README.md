# The Weighing

An approximate rating test. Twenty rated puzzles, chosen one at a time to sit near your current estimate. Static files, no server; nothing leaves the device.

- `elo.js` the maths: belief over puzzle strength, updated after each answer, then converted to a rapid rating with a range
- `puzzles.js` 700 puzzles in five skills, with their Lichess ratings; `whys.json` a reason for every wrong first move
- `weigh.js` the flow. The 3D scene is shared with `../grain/stage.js`

Calibration (23 December 2026): 1,115 Lichess players from public arenas, each with a settled puzzle rating (200+ solved, deviation 100 or less) and a settled rapid rating
(50+ games, deviation 90 or less). rapid = 0.707 x puzzle + 325, residual 209 points, correlation 0.76. Only ratings were kept, no names.
Chess.com and FIDE figures use NoseKnowsAll's 2024 converter (lichess.org/@/NoseKnowsAll/blog, "Introducing a universal rating converter for 2024").
Limits: arena regulars are not everyone, puzzles have no clock or openings, and results are not official ratings.
