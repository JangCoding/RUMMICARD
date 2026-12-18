const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('./rules.js');

const c = (suit, rank) => ({ id: `${suit}_${rank}`, suit, rank, isJoker: false });
const jk = (n = 1) => ({ id: `JK_${n}`, suit: 'JOKER', rank: 0, isJoker: true });

test('deck has 54 unique cards', () => {
  const deck = R.createDeck();
  assert.equal(deck.length, 54);
  assert.equal(new Set(deck.map((x) => x.id)).size, 54);
});

test('2 Card: same rank or 1 joker allowed, 2 jokers rejected', () => {
  const m1 = R.evaluateMeld([c('S', 1), c('H', 1)]);
  assert.equal(m1.valid, true);
  assert.equal(m1.type, 'two_card');
  assert.equal(m1.score, 2);
  assert.equal(m1.canFirstRegister, false);

  const m2 = R.evaluateMeld([c('D', 7), jk(1)]);
  assert.equal(m2.valid, true);
  assert.equal(m2.score, 14);

  const m3 = R.evaluateMeld([jk(1), jk(2)]);
  assert.equal(m3.valid, false);
});

test('1 real card + 2 jokers picks higher-scoring S-Straight over 3 Card when better', () => {
  // A + 2 jokers: 3 Card = 3 pts vs Q-K-A = 24 pts -> S-Straight!
  const m = R.evaluateMeld([c('S', 1), jk(1), jk(2)]);
  assert.equal(m.valid, true);
  assert.equal(m.type, 'short_straight');
  assert.equal(m.score, 24);
  assert.deepEqual(m.orderedIds, ['JK_1', 'JK_2', 'S_1']);

  // K + 2 jokers: 3 Card = 36 pts vs J-Q-K = 33 pts -> 3 Card!
  const m2 = R.evaluateMeld([c('S', 13), jk(1), jk(2)]);
  assert.equal(m2.valid, true);
  assert.equal(m2.type, 'three_card');
  assert.equal(m2.score, 36);
});

test('S-Straight and L-Straight rules & orderedIds consistency', () => {
  assert.equal(R.evaluateMeld([c('H', 4), c('H', 5), c('H', 6)]).type, 'short_straight');
  assert.equal(R.evaluateMeld([c('H', 4), c('H', 5), c('H', 6), c('H', 7)]).type, 'short_straight');
  assert.equal(R.evaluateMeld([c('H', 4), c('D', 5), c('H', 6)]).valid, false);
  assert.equal(R.evaluateMeld([c('H', 13), c('H', 1), c('H', 2)]).valid, false);

  const ls = R.evaluateMeld([c('S', 2), c('H', 3), c('D', 4), c('C', 5), c('S', 6)]);
  assert.equal(ls.valid, true);
  assert.equal(ls.type, 'long_straight');
  assert.equal(ls.canFirstRegister, true);
  assert.equal(ls.score, 20);
});

test('Full House supports 2 distinct ranks and 3-of-a-kind + 2 jokers', () => {
  const fh1 = R.evaluateMeld([c('S', 8), c('H', 8), c('D', 8), c('C', 3), c('S', 3)]);
  assert.equal(fh1.valid, true);
  assert.equal(fh1.type, 'full_house');
  assert.equal(fh1.score, 30);

  const fh2 = R.evaluateMeld([c('S', 7), c('H', 7), c('D', 7), jk(1), jk(2)]);
  assert.equal(fh2.valid, true);
  assert.equal(fh2.type, 'full_house');
  assert.equal(fh2.score, 45); // 7*3 + 12*2
});

test('Royal Straight Flush instant win without joker', () => {
  const rsf = R.evaluateMeld([c('S', 10), c('S', 11), c('S', 12), c('S', 13), c('S', 1)]);
  assert.equal(rsf.valid, true);
  assert.equal(rsf.isRoyalStraightFlush, true);

  const notRsf = R.evaluateMeld([c('S', 10), c('S', 11), jk(1), c('S', 13), c('S', 1)]);
  assert.equal(notRsf.valid, true);
  assert.equal(notRsf.isRoyalStraightFlush, false);
});

test('validateTurnEnd enforces 12+ first registration and no 2 Card on first registration', () => {
  // < 12 pts fails
  const low = R.validateTurnEnd({
    isRegistered: false,
    initialBoard: [],
    currentBoard: [[c('S', 3), c('H', 3), c('D', 3)]],
    initialHand: [c('S', 3), c('H', 3), c('D', 3), c('C', 9)],
    currentHand: [c('C', 9)],
  });
  assert.equal(low.valid, false);
  assert.equal(low.errorKey, 'errFirstRegPoints');

  // >= 12 across two valid sets passes
  const multi = R.validateTurnEnd({
    isRegistered: false,
    initialBoard: [],
    currentBoard: [
      [c('S', 3), c('H', 3), c('D', 3)],
      [c('S', 2), c('H', 2), c('D', 2)],
    ],
    initialHand: [c('S', 3), c('H', 3), c('D', 3), c('S', 2), c('H', 2), c('D', 2), c('C', 9)],
    currentHand: [c('C', 9)],
  });
  assert.equal(multi.valid, true);

  // 2 Card on first registration fails even if another set >= 12
  const withTwo = R.validateTurnEnd({
    isRegistered: false,
    initialBoard: [],
    currentBoard: [
      [c('S', 13), c('H', 13), c('D', 13)],
      [c('S', 5), c('H', 5)],
    ],
    initialHand: [c('S', 13), c('H', 13), c('D', 13), c('S', 5), c('H', 5), c('C', 9)],
    currentHand: [c('C', 9)],
  });
  assert.equal(withTwo.valid, false);
  assert.equal(withTwo.errorKey, 'errFirstRegTwoCard');
});

test('calculateHandScore sums card values with Joker = 12', () => {
  assert.equal(R.calculateHandScore([c('S', 1), c('H', 11), jk(1)]), 1 + 10 + 12);
});

test('Flush (5 same-suit non-consecutive) is valid and Royal SF takes priority', () => {
  const fl = R.evaluateMeld([c('H', 2), c('H', 5), c('H', 7), c('H', 9), c('H', 13)]);
  assert.equal(fl.valid, true);
  assert.equal(fl.type, 'flush');
  assert.equal(fl.score, 2 + 5 + 7 + 9 + 12);
  assert.equal(fl.canFirstRegister, true);

  const flJk = R.evaluateMeld([c('S', 2), c('S', 5), c('S', 7), c('S', 9), jk(1)]);
  assert.equal(flJk.valid, true);
  assert.equal(flJk.type, 'flush');
  assert.equal(flJk.score, 2 + 5 + 7 + 9 + 12); // joker takes K=12

  // 10-J-Q-K-A same suit must still be Royal SF, not Flush
  const rsf = R.evaluateMeld([c('D', 10), c('D', 11), c('D', 12), c('D', 13), c('D', 1)]);
  assert.equal(rsf.isRoyalStraightFlush, true);
});
