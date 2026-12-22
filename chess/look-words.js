/* Every sentence One Look says about a position. A card is [sentence, { play, ar, cam }]:
   play = moves from the position, ar = arrows drawn after them, cam = squares to fly to. */
export const WORDS = {
  lcsed9q2: { th: 'The queen wants your b-pawn. Then your knight and rook.', ev: 'Material is level. The rest has to come from one move.', cards: [
    ['One knight guards their whole queen.', { cam: ['c3', 'b5'], ar: ['c3b5 guard'] }], ['So take the knight.', { play: ['b4c3'] }], ['They trade queens. You keep an extra piece.', { play: ['b4c3', 'b5a5', 'c3a5'] }],
    ['The real player traded queens and let it go.', { play: ['a5b5', 'c3b5'] }], ['Find the guard. Then remove it.', {}]] },
  '1MBshbGG': { th: 'They want the queen trade. It also saves their bishop.', ev: "You're a knight down, and still better. One move must win it back.", cards: [
    ['Everyone stares at the queens.', { cam: ['g5', 'f4'], ar: ['f4g5 op'] }], ['Nobody guards the bishop.', { play: ['e1e6'] }], ['Queens go. Your knight lands guarding the rook.', { play: ['e1e6', 'f4g5', 'f3g5'], ar: ['g5e6 guard'] }],
    ['The real player took the queen. Their knight came to guard the bishop.', { play: ['g5f4', 'g6f4'], ar: ['f4e6 op'] }], ['Before an automatic trade, look elsewhere.', {}]] },
  '25dkInUs': { th: 'The rook simply takes your loose bishop.', ev: 'Level material. Your two bishops are strong, but both are loose.', cards: [
    ['Two bishops, no guards.', { cam: ['e3', 'f5'] }], ['Bring the sleeping rook. It guards one and joins the game.', { play: ['a8e8'], ar: ['e8e3 guard'] }], ['The real player hit the queen first. That works too.', { play: ['a8d8'], ar: ['d8d1 me'] }],
    ['Something loose? Defend it with a move you wanted anyway.', {}]] },
  kbGEQaWJ: { th: 'Their queen takes your knight for free.', ev: 'Level material. Their king is airy, but your knight is hanging.', cards: [
    ['Their last move attacked your knight.', { cam: ['h4', 'g5'], ar: ['g5h4 op'] }], ['Guard it, and offer the queens.', { play: ['d1g4'], ar: ['g4h4 guard'] }], ['The real player moved the queen and forgot the knight.', { play: ['d1f3', 'g5h4'] }],
    ['First ask what their last move attacked.', {}]] },
  nUgnpFk0: { th: 'Your f-pawn is about to fall.', ev: 'Level material. But their king is thin and their queen is unguarded.', cards: [
    ["Don't guard the pawn. Hit the queen.", { play: ['c6d4'], ar: ['d4f3 me'] }], ['The knight also eyes a fork of both rooks.', { play: ['c6d4'], ar: ['d4c2 me'] }], ["The real player's rook move let the pawn go.", { play: ['h8g8', 'f3f6'] }],
    ['Attacked? Look for a bigger attack.', {}]] },
  YFecocaK: { th: 'They want your central knight, and a pawn with it.', ev: 'Your pieces crowd their king. Only your centre is shaky.', cards: [
    ['This knight holds everything together.', { cam: ['e5'] }], ['One pawn makes it permanent.', { play: ['f2f4'], ar: ['f4e5 guard'] }], ['If they take, your pawn forks two pieces.', { play: ['f2f4', 'c6e5', 'f4e5'], ar: ['e5d6 me', 'e5f6 me'] }],
    ['The real player pulled the bishop back instead.', { play: ['h6f4'] }], ['Support your best piece without retreating the others.', {}]] },
  Gs3B4GH4: { th: 'The queen takes your knight.', ev: "You're a pawn up. But your rook is buried and two things hang.", cards: [
    ['Two problems: the knight and the b-pawn.', { ar: ['e4f4 op', 'e4b7 op'] }], ['One square solves both.', { play: ['f4d5'] }], ['The real player hit the queen. It just took the knight.', { play: ['f7f5', 'e4f4'] }],
    ['Two problems? Find the one square that fixes both.', {}]] },
  qdznuddT: { th: 'Nothing. This is a quiet moment.', ev: "You're a little freer. Nothing is forced.", cards: [
    ['This knight wants to come out.', { cam: ['b7'], ar: ['b7c5 op', 'b7a5 op'] }], ['One pawn shuts both doors.', { play: ['b2b4'], ar: ['b4c5 guard', 'b4a5 guard'] }], ['The real player took a pawn. The knight jumped out, and the rook hit the queen.', { play: ['d3b5', 'b7c5'], ar: ['b8b5 op'] }],
    ['When it is quiet, keep their worst piece bad.', {}]] },
  VcSeNBuu: { th: "Nothing. So it's your turn to act.", ev: "You're two pawns down. But their queen is far from home.", cards: [
    ['Your own pawn blocks your queen.', { ar: ['g5g2 me', 'd5e4 guard'] }], ['Push it, and mate is threatened.', { play: ['e4e3'], ar: ['d5g2 me'] }], ['They stop mate. The pawn forks both rooks.', { play: ['e4e3', 'f2f3', 'e3e2'], ar: ['e2d1 me', 'e2f1 me'] }],
    ['The real player pushed the other pawn.', { play: ['f5f4'] }], ["Check what blocks your attack. Sometimes it's you.", {}]] },
  S8kUZySX: { th: "Nothing. You're free to attack.", ev: 'Level material. But you own the open file and their queen is cramped.', cards: [
    ["Count the queen's safe squares.", { cam: ['f5'] }], ['One pawn move, and it crawls home.', { play: ['g2g4', 'f5c8'] }], ['The real player traded off the best knight.', { play: ['f4g6'] }],
    ['A queen with few exits is a target.', {}]] }
};
