/* =====================================================================
   Guess the Move: three classic games from the fianchetto family.
   Moves were checked for legality with chess.js; the King's Indian game
   was cross-checked against a published score of Taimanov–Najdorf 1953.
   Notes are keyed by ply (0 = White's 1st move, 1 = Black's 1st move…)
   and appear right after that move is played on the board.
   ===================================================================== */
window.GUESS_GAMES = [
  {
    id: 'kid',
    family: "King's Indian Defence",
    emoji: '🏰',
    title: 'The g-pawn that knocked down a fortress',
    white: 'Mark Taimanov', black: 'Miguel Najdorf',
    event: 'Zurich Candidates', year: 1953, result: '0-1',
    side: 'b',
    intro: "Zurich, 1953. Fifteen of the strongest players alive are fighting for the right to challenge the world champion. Miguel Najdorf takes Black and picks the King's Indian, which was still a young, 'risky' opening back then. Watch the deal both players make: White closes the centre and attacks on the queenside, while Black attacks the king with a pawn march: …f5, …f4, …g5, …g4, …g3. The game won the tournament's first brilliancy prize. <b>You are Najdorf.</b>",
    pgn: "1.d4 Nf6 2.c4 g6 3.Nc3 Bg7 4.e4 d6 5.Nf3 O-O 6.Be2 e5 7.O-O Nc6 8.d5 Ne7 9.Ne1 Nd7 10.Be3 f5 11.f3 f4 12.Bf2 g5 13.Nd3 Nf6 14.c5 Ng6 15.Rc1 Rf7 16.Rc2 Bf8 17.cxd6 cxd6 18.Qd2 g4 19.Rfc1 g3 20.hxg3 fxg3 21.Bxg3 Nh5 22.Bh2 Be7 23.Nb1 Bd7 24.Qe1 Bg5 25.Nd2 Be3+ 26.Kh1 Qg5 27.Bf1 Raf8 28.Rd1 b5 29.a4 a6 30.axb5 axb5 31.Rc7 Rg7 32.Nb3 Nh4 33.Rc2 Bh3 34.Qe2 Nxg2 35.Bxg2 Bxg2+ 36.Qxg2 Qh4 37.Qxg7+ Kxg7 38.Rg2+ Kh8 39.Ne1 Nf4 40.Rg3 Bf2 41.Rg4 Qh3 42.Nd2 h5 43.Rg5",
    notes: {
      14: "<b>8.d5 locks the centre.</b> Rule of thumb: attack on the side your pawn chain points to. White's chain (e4–d5) points at the queenside, so White wants c4–c5. Black's chain (e5–d6) points at the kingside, so Black wants …f5.",
      19: "<b>…f5: here comes the storm.</b> This is the King's Indian heartbeat: …f5, then …f4, then the g-pawn.",
      21: "<b>…f4</b> shuts White's dark-squared bishop out of the kingside and grabs space. The g-pawn is next.",
      26: "<b>14.c5:</b> White's attack arrives on the queenside. It's a race now: whoever breaks through to the enemy king first usually wins.",
      37: "<b>…g3! A pawn sacrifice.</b> To take it, White has to open lines next to his own king.",
      67: "<b>…Nxg2!</b> The knight smashes the king's shelter. Najdorf gives material to get at the king.",
      84: "White resigned. Black's pieces are swarming all around the white king."
    }
  },
  {
    id: 'pirc',
    family: 'Pirc Defence',
    emoji: '👑',
    title: 'The king who walked to d1',
    white: 'Garry Kasparov', black: 'Veselin Topalov',
    event: 'Wijk aan Zee', year: 1999, result: '1-0',
    side: 'b',
    intro: "Wijk aan Zee, 1999. Topalov plays the Pirc, and Kasparov answers with the setup you'll meet all the time at club level: Be3, Qd2, f3, with ideas of Bh6 and castling long. Topalov doesn't castle into the storm. He expands with …c6 and …b5 first. Then, on move 24, Kasparov sacrifices a rook and chases Black's king from b8 to d1. It's often called <i>Kasparov's Immortal</i>. <b>You are Topalov</b> (the Pirc side). Switch to White if you want to try to find Kasparov's combination yourself.",
    pgn: "1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Be3 Bg7 5.Qd2 c6 6.f3 b5 7.Nge2 Nbd7 8.Bh6 Bxh6 9.Qxh6 Bb7 10.a3 e5 11.O-O-O Qe7 12.Kb1 a6 13.Nc1 O-O-O 14.Nb3 exd4 15.Rxd4 c5 16.Rd1 Nb6 17.g3 Kb8 18.Na5 Ba8 19.Bh3 d5 20.Qf4+ Ka7 21.Rhe1 d4 22.Nd5 Nbxd5 23.exd5 Qd6 24.Rxd4 cxd4 25.Re7+ Kb6 26.Qxd4+ Kxa5 27.b4+ Ka4 28.Qc3 Qxd5 29.Ra7 Bb7 30.Rxb7 Qc4 31.Qxf6 Kxa3 32.Qxa6+ Kxb4 33.c3+ Kxc3 34.Qa1+ Kd2 35.Qb2+ Kd1 36.Bf1 Rd2 37.Rd7 Rxd7 38.Bxc4 bxc4 39.Qxh8 Rd3 40.Qa8 c3 41.Qa4+ Ke1 42.f4 f5 43.Kc1 Rd2 44.Qa7",
    notes: {
      11: "<b>…b5 before castling.</b> Don't castle into the storm. While White's king stays in the middle, keep your options open and grab queenside space.",
      15: "<b>Bh6 swaps off the fianchetto bishop</b>, the defender's most important piece in Pirc and King's Indian structures. Remember this pattern: it's the club player's favourite plan against you.",
      25: "<b>Topalov castles long.</b> With White's king on b1, both kings now live on the queenside.",
      46: "<b>24.Rxd4!!</b> The famous rook sacrifice. After …cxd4, Re7+ starts a king hunt across the whole board.",
      51: "Black's king is being dragged up the board: b8 → a7 → b6 → a5 → …",
      69: "<b>The king has walked from b8 to d1</b>, straight into White's back yard.",
      86: "Black resigned. One of the most famous attacking games ever played."
    }
  },
  {
    id: 'kia',
    family: "King's Indian Attack",
    emoji: '⚔️',
    title: 'The reversed King\'s Indian',
    white: 'Robert James Fischer', black: 'Ganzorigiin Myagmarsuren',
    event: 'Sousse Interzonal', year: 1967, result: '1-0',
    side: 'w',
    intro: "Sousse, 1967. Fischer plays the King's Indian Attack: the King's Indian setup with the white pieces, so with an extra move. Against Black's French-style centre he plays e5 to lock things. Then the familiar deal again: Black storms the queenside (…b5–b4, …a5–a4), and White goes for the king with h4, the knight hop Nd2–f1–e3, Ng5 and Qh5. <b>You are Fischer.</b>",
    pgn: "1.e4 e6 2.d3 d5 3.Nd2 Nf6 4.g3 c5 5.Bg2 Nc6 6.Ngf3 Be7 7.O-O O-O 8.e5 Nd7 9.Re1 b5 10.Nf1 b4 11.h4 a5 12.Bf4 a4 13.a3 bxa3 14.bxa3 Na5 15.Ne3 Ba6 16.Bh3 d4 17.Nf1 Nb6 18.Ng5 Nd5 19.Bd2 Bxg5 20.Bxg5 Qd7 21.Qh5 Rfc8 22.Nd2 Nc3 23.Bf6 Qe8 24.Ne4 g6 25.Qg5 Nxe4 26.Rxe4 c4 27.h5 cxd3 28.Rh4 Ra7 29.Bg2 dxc2 30.Qh6 Qf8 31.Qxh7+",
    notes: {
      14: "<b>8.e5 grabs space</b> and kicks the f6-knight away from its best defensive post. From here White attacks on the kingside and Black on the queenside.",
      19: "<b>Black's queenside storm:</b> …b5–b4, then …a5–a4. It's fast, but it's a long way from White's king.",
      20: "<b>11.h4</b>: Fischer's kingside expansion. It supports a knight on g5 and later h4–h5.",
      34: "<b>18.Ng5</b>: the knight jumps toward Black's king, eyeing h7 and f7.",
      40: "<b>21.Qh5</b>: the queen joins the attack. Count the attackers and the defenders around Black's king.",
      44: "<b>23.Bf6!</b> The bishop plants itself deep in Black's camp, controlling the dark squares around the king.",
      60: "<b>31.Qxh7+!! and Black resigned.</b> 31…Kxh7 32.hxg6+ (a discovered check from the h4 rook) Kxg6 33.Be4 is mate."
    }
  }
];
