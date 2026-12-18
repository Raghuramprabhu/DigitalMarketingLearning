/* One entry per person. To show a real photo on the card, put a file you have the rights to in
   forklore/people/ and set photo: { src: 'people/morphy.jpg', credit: 'Who to credit' }. */
window.FK_PEOPLE = {
  morphy: {
    name: 'Paul Morphy', years: '1837–1884', from: 'New Orleans', his: 'his', photo: null,
    quote: 'Chess never has been and never can be aught but a recreation.',
    by: 'Paul Morphy, at a dinner in his honour, New York, 1859',
    pages: [
      { panels: [
        ['m1', 'New Orleans, 1840s. Nobody teaches little Paul chess. He just watches the grown-ups play.'],
        ['m2', '1846. General Winfield Scott asks for a worthy opponent. They bring him a nine-year-old.', { t: 'Is this a joke?', x: 38, y: 5, tail: 'l' }]] },
      { knight: 'The boy won both games. Generals hate this one trick.', panels: [
        ['m3', '1857. He has finished his law degree. He is too young to practise law.', { t: 'So… chess?', x: 18, y: 6, tail: 'l' }],
        ['m4', 'New York, the first American Chess Congress. Paul is 20, and in the final he meets Louis Paulsen.']] },
      { guess: 'paulsen', age: 20, title: 'New York, 1857. He is 20.',
        ask: 'Morphy has Black. White’s queen on a6 wants to swap queens. Morphy has a much ruder idea. What does he play?',
        hints: ['It’s his queen. She isn’t going home.', 'What is the bishop on f3 protecting? Take the protector.'],
        near: { d3a6: 'Sensible. Safe. Nobody has ever made a comic about it.' },
        won: 'He gave a whole queen for one bishop, and White’s king never got out of the corner. Paulsen resigned eleven moves later.' },
      { panels: [
        ['m5', 'Paris, 1858. A night at the opera. A duke and a count want a game, right there in the box.', { t: 'Two of us. One of you.', x: 5, y: 9, tail: 'l' }]] },
      { guess: 'opera', then: 'opera2', age: 21, title: 'Paris, 1858. He is 21.',
        ask: 'Morphy has White. Every piece he has left is awake. Black’s bishop and rook by the king haven’t moved all game. Finish it in two moves.',
        hints: ['Give away the most expensive thing you own.', 'The queen goes to the back row, right next to the rook’s target.'],
        near: { b3b7: 'That wins too, slowly. The opera isn’t that long.' },
        mid: 'They had to take her. Now finish it.',
        hints2: ['Look down the d-file.', 'Rook to the very end of the d-file.'],
        won: 'Checkmate with a rook and a bishop, the last two pieces he had. It may be the most replayed game in history.' },
      { panels: [
        ['m6', '1859. He sails home as the best player alive. Cities throw parties for him.'],
        ['m7', 'Then he opens a law office. And closes it. He tries at least three times. He almost never plays again.']] }
    ],
    steal: [['On the board', 'Bring everyone before you attack. At the opera, every one of his pieces joined the fight. Two of theirs never left home.'],
      ['Off the board', 'Being brilliant at something doesn’t mean it has to be your whole life. He got to decide. So do you.']]
  },
  khan: {
    name: 'Sultan Khan', years: '1903–1966', from: 'Mitha Tiwana, Punjab', his: 'his', photo: null,
    quote: '…a genius for chess which is nothing short of extraordinary.',
    by: 'José Raúl Capablanca, about Sultan Khan',
    pages: [
      { panels: [
        ['k1', 'A village in Punjab. At nine, he learns chess from his father. Indian chess, with its own rules.'],
        ['k2', 'In this game, a pawn never leaps two squares. You walk. One step, then the next.']] },
      { panels: [
        ['k3', '1928. He enters the all-India championship. Eight wins, one draw, no losses.'],
        ['k4', '1929. His patron, Sir Umar Hayat Khan, takes him to London. Different rules. Different weather.', { t: 'Is it always like this?', x: 40, y: 8, tail: 'l' }]] },
      { knight: 'That same summer he became British champion. On the new rules. I needed longer to find the kitchen.', panels: [
        ['k8', 'Within months, he is champion of Britain. The winter after next, a former world champion sits down opposite him: José Raúl Capablanca.']] },
      { guess: 'kd2', age: 'in his twenties', title: 'Hastings, winter 1930–31.',
        ask: 'Khan has White. Capablanca has just crashed a rook into c1 with check, and he is hunting Khan’s queen. Where does Khan go?',
        hints: ['It’s check. Taking the rook looks natural. He didn’t.', 'The king takes one step forward, towards the trouble.'],
        near: { a1c1: 'The obvious move, and it’s only so-so. He saw further.' },
        won: 'He walked into the trap on purpose. Capablanca won the queen and paid two rooks for her. Now his own queen has nothing to bite.' },
      { guess: 'rxb6', age: 'in his twenties', title: 'Thirty-nine moves later.',
        ask: 'Same game. Khan’s rooks have squeezed Black for hours. Now a door opens. How does he walk in?',
        hints: ['The rook on c6 is hungry.', 'Take the b-pawn. The road for your own pawn opens.'],
        near: {},
        won: 'The b-pawn runs, the rook reaches b8, and Capablanca resigns. One step, then the next.' },
      { panels: [
        ['k5', 'He wins the British title again in 1932 and 1933. But the damp never lets him go: malaria, colds, flu.'],
        ['k6', 'December 1933. He goes home to Punjab. After one more match in 1935, chess never hears from him again.']] },
      { panels: [
        ['k7', '2024. Almost 58 years after his death, the chess world names him an honorary grandmaster.']] }
    ],
    steal: [['On the board', 'Not every check needs a brave answer. Sometimes one calm step towards the danger takes all its power away.'],
      ['Off the board', 'New rules are not a reason to stay out of the game. Walk. One step, then the next.']]
  },
  menchik: {
    name: 'Vera Menchik', years: '1906–1944', from: 'Moscow, then Hastings', his: 'her', photo: null,
    quote: '…gave birth to my sporting spirit.',
    by: 'Vera Menchik, on her first tournament, at school',
    pages: [
      { panels: [
        ['v1', 'Moscow. Vera is nine when her father teaches her chess.'],
        ['v2', 'Then the Revolution comes. Strangers move in, and the family shares its flat.']] },
      { panels: [
        ['v3', '1921. Her mother takes the girls to Hastings, England. Vera speaks only Russian.'],
        ['v4', 'So she finds a place where nobody needs to talk. At 17, she joins the chess club.']] },
      { panels: [
        ['v5', '1927. At 21, she becomes the first Women’s World Champion.'],
        ['v6', 'Carlsbad, 1929. A master named Albert Becker has a joke: whoever loses to her must join a club.', { t: 'The Vera Menchik Club!', x: 45, y: 5, tail: 'l' }]] },
      { knight: 'Round three. Becker against Menchik. I had popcorn.', panels: [
        ['v7', 'Becker lost. The club had its first member.']] },
      { guess: 'f6', age: 25, title: 'London, 1932. She is 25.',
        ask: 'Menchik has White against Sir George Thomas, a British champion. Black’s king looks cosy. Ruin that.',
        hints: ['A pawn can be very rude.', 'Push the f-pawn with check. It’s the crack in the wall.'],
        near: {},
        won: 'The pawn can’t be swallowed, the king runs to the corner, and the h-file is about to open.' },
      { guess: 'qxh7', age: 25, title: 'Four moves later.',
        ask: 'Same game. Black hopes to survive. Vera sees mate in three. What does she give up?',
        hints: ['The queen has already decided.', 'Only the king guards h7.'],
        near: { g1h1: 'That mates too, one move slower. She found something louder.' },
        won: 'He resigned on the spot. You just watched the mate he didn’t wait for. Welcome to the club, Sir George.' },
      { panels: [
        ['v8', 'London, 26 June 1944. A flying bomb hits her home. Vera, her sister and her mother are killed. She was 38, and still champion.']] }
    ],
    steal: [['On the board', 'Open the line first, then spend the queen. The sacrifice only worked because the h-file was ready.'],
      ['Off the board', 'When people laugh at you, you don’t owe them a speech. Sit down and play.']]
  },
  tal: {
    name: 'Mikhail Tal', years: '1936–1992', from: 'Riga', his: 'his', photo: null,
    quote: 'Good, in that all other continuations are bad.',
    by: 'Mikhail Tal, on his knight move to f4, The Life and Games of Mikhail Tal',
    pages: [
      { panels: [
        ['t1', 'Riga. Misha is born with three fingers on his right hand. At three, he can read.'],
        ['t2', 'At six he learns chess from his father, a doctor. The waiting room becomes his first tournament.', { t: 'Next patient, please.', x: 3, y: 5, tail: 'l' }]] },
      { panels: [
        ['t3', '1957. At 20, he is champion of the Soviet Union.'],
        ['t4', 'Moscow, 1960. Now the world champion: Mikhail Botvinnik, who likes everything in order.']] },
      { guess: 'nf4', age: 23, title: 'Moscow, 1960. He is 23.',
        ask: 'Game six. Tal has Black. A sensible person would bring the knight on h5 back home. What does Tal do?',
        hints: ['The knight. But not backwards.', 'Put it on f4, where a pawn can simply take it.'],
        near: { h5f6: 'Computers agree with you. Tal would be bored by both of you.' },
        won: 'The hall got so loud that they moved the game to a back room. Computers say the sacrifice isn’t fully sound. But Botvinnik had to prove it with his clock running.' },
      { guess: 'f3', age: 23, title: 'Three moves later.',
        ask: 'Same game. White’s rook attacks Tal’s queen. Moving her is the polite answer. What is Tal’s answer?',
        hints: ['Forget the queen. Look at a pawn.', 'The pawn on f4 attacks a queen too.'],
        near: { f5b1: 'Greedy, and playable. Tal wanted more noise.' },
        won: 'Queen for queen, and White’s house falls down. Tal wins in 47 moves.' },
      { panels: [
        ['t5', 'World champion at 23. The youngest there had ever been.']] },
      { panels: [
        ['t6', 'Another day, another knight to sacrifice. A silly rhyme pops up: how do you pull a hippo out of a marsh? Jacks? Levers? A helicopter?']] },
      { panels: [
        ['t7', 'He gives up on the hippo and plays the knight on instinct. The papers admire his careful thinking.', { t: 'Sorry, hippo.', x: 60, y: 4, tail: 'r' }]] },
      { panels: [
        ['t8', 'Moscow, May 1992. He is in hospital, dying. He slips out to play blitz.'],
        ['t9', 'And he beats Garry Kasparov, the world champion, whose time runs out. A month later, Tal is gone.']] }
    ],
    steal: [['On the board', 'A move doesn’t have to be perfect. It has to ask a question your opponent can’t answer in time.'],
      ['Off the board', 'Nobody gets to wait until they feel sure. Play the next move anyway.']]
  }
};
window.FK_SAYS = {
  empty: ['Nobody made history here. I had lunch here once. Nearly.', 'Empty. I came all this way in an L for nothing.', 'This square is available. Enquire with the queen.', 'Nothing here but crumbs. Not mine, sadly.'],
  wrong: ['Legal. Also, no.', 'I played that once. I was eaten.', 'A fine move, in a different game.', 'The queen is laughing at us.', 'Bold. Wrong, but bold.'],
  right: ['Yes! That’s the one.', 'You’ve been here before, haven’t you?', 'Exactly that. I’d have tripped.'],
  turn: 'That piece isn’t yours to move.'
};
