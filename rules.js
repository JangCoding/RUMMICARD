(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TrumiRules = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SUITS = ['S', 'C', 'H', 'D'];
  const SUIT_SYMBOLS = { S: '♠', C: '♣', H: '♥', D: '♦' };
  const SUIT_NAMES = { S: '스페이드', C: '클로버', H: '하트', D: '다이아' };

  const MELD_NAMES = {
    two_card: '2 Card',
    three_card: '3 Card',
    four_card: '4 Card',
    short_straight: 'S-Straight',
    long_straight: 'L-Straight',
    full_house: 'Full House',
    flush: 'Flush',
  };

  function rankLabel(rank) {
    if (rank === 1 || rank === 14) return 'A';
    if (rank === 11) return 'J';
    if (rank === 12) return 'Q';
    if (rank === 13) return 'K';
    return String(rank);
  }

  function cardRankValue(rank) {
    if (rank === 1 || rank === 14) return 1;
    if (rank === 11) return 10;
    if (rank === 12) return 11;
    if (rank === 13) return 12;
    return rank;
  }

  function createDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (let rank = 1; rank <= 13; rank++) {
        deck.push({ id: `${suit}_${rank}`, suit, rank, isJoker: false });
      }
    }
    deck.push({ id: 'JK_1', suit: 'JOKER', rank: 0, isJoker: true });
    deck.push({ id: 'JK_2', suit: 'JOKER', rank: 0, isJoker: true });
    return deck;
  }

  function shuffleDeck(deck, rng = Math.random) {
    const arr = deck.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function hasDuplicateRealCards(nonJokers) {
    const seen = new Set();
    for (const c of nonJokers) {
      const key = `${c.suit}_${c.rank}`;
      if (seen.has(key)) return true;
      seen.add(key);
    }
    return false;
  }

  function invalidResult(reasonKey, reason, reasonParams = null) {
    return {
      valid: false,
      type: null,
      name: 'Invalid',
      score: 0,
      canFirstRegister: false,
      isRoyalStraightFlush: false,
      orderedIds: null,
      reasonKey,
      reasonParams,
      reason,
    };
  }

  /**
   * Evaluate a group of cards against the 6 allowed melds.
   */
  function evaluateMeld(cards) {
    if (!Array.isArray(cards) || cards.length < 2) {
      return invalidResult('errNeedTwo', '최소 2장 이상의 카드가 필요합니다.');
    }

    const jokers = cards.filter((c) => c.isJoker);
    const nonJokers = cards.filter((c) => !c.isJoker);
    const jokerCount = jokers.length;

    if (hasDuplicateRealCards(nonJokers)) {
      return invalidResult('errDuplicate', '중복된 카드가 있습니다.');
    }

    const len = cards.length;

    // 1. 2 Card: same rank, at least 1 real card
    if (len === 2) {
      if (nonJokers.length === 0) {
        return invalidResult('errTwoJokerOnly', '조커만 2장으로는 낼 수 없습니다.');
      }
      if (nonJokers.length === 1 || nonJokers[0].rank === nonJokers[1].rank) {
        const val = cardRankValue(nonJokers[0].rank);
        return {
          valid: true,
          type: 'two_card',
          name: MELD_NAMES.two_card,
          score: val * 2,
          canFirstRegister: false,
          isRoyalStraightFlush: false,
          orderedIds: null,
          reasonKey: null,
          reasonParams: null,
          reason: null,
        };
      }
      return invalidResult('errTwoSameRank', '2장은 같은 숫자여야 합니다.');
    }

    const uniqueRanks = new Set(nonJokers.map((c) => c.rank));
    const uniqueSuits = new Set(nonJokers.map((c) => c.suit));

    // Candidate 3 Card (may compete with S-Straight when 1 real + 2 jokers)
    let threeCardCandidate = null;
    if (len === 3 && nonJokers.length >= 1 && uniqueRanks.size === 1) {
      const val = cardRankValue(nonJokers[0].rank);
      threeCardCandidate = {
        valid: true,
        type: 'three_card',
        name: MELD_NAMES.three_card,
        score: val * 3,
        canFirstRegister: true,
        isRoyalStraightFlush: false,
        orderedIds: null,
        reasonKey: null,
        reasonParams: null,
        reason: null,
      };
    }

    // 3. 4 Card: 4 cards, same rank
    if (len === 4 && nonJokers.length >= 1 && uniqueRanks.size === 1) {
      const val = cardRankValue(nonJokers[0].rank);
      return {
        valid: true,
        type: 'four_card',
        name: MELD_NAMES.four_card,
        score: val * 4,
        canFirstRegister: true,
        isRoyalStraightFlush: false,
        orderedIds: null,
        reasonKey: null,
        reasonParams: null,
        reason: null,
      };
    }

    // 4. Full House: 5 cards = 3 of rank A + 2 of rank B (also 3 real + 2 jokers)
    if (len === 5 && uniqueRanks.size === 1 && nonJokers.length === 3 && jokerCount === 2) {
      const r = nonJokers[0].rank;
      // 3 of r + 2 jokers acting as highest pair (K=12)
      const score = 3 * cardRankValue(r) + 2 * 12;
      return {
        valid: true,
        type: 'full_house',
        name: MELD_NAMES.full_house,
        score,
        canFirstRegister: true,
        isRoyalStraightFlush: false,
        orderedIds: null,
        reasonKey: null,
        reasonParams: null,
        reason: null,
      };
    }

    if (len === 5 && uniqueRanks.size === 2) {
      const counts = {};
      for (const c of nonJokers) {
        counts[c.rank] = (counts[c.rank] || 0) + 1;
      }
      const [r1, r2] = Object.keys(counts).map(Number);
      const c1 = counts[r1];
      const c2 = counts[r2];

      let bestScore = -1;
      if (c1 <= 3 && c2 <= 2) {
        bestScore = Math.max(bestScore, 3 * cardRankValue(r1) + 2 * cardRankValue(r2));
      }
      if (c1 <= 2 && c2 <= 3) {
        bestScore = Math.max(bestScore, 2 * cardRankValue(r1) + 3 * cardRankValue(r2));
      }

      if (bestScore >= 0) {
        return {
          valid: true,
          type: 'full_house',
          name: MELD_NAMES.full_house,
          score: bestScore,
          canFirstRegister: true,
          isRoyalStraightFlush: false,
          orderedIds: null,
          reasonKey: null,
          reasonParams: null,
          reason: null,
        };
      }
    }

    // 5 & 6. Straights (S-Straight: 3-4 same suit, L-Straight: 5+ any suit)
    let straightCandidate = null;
    if (len >= 3 && len <= 13) {
      const isShort = len === 3 || len === 4;
      const sameSuit = uniqueSuits.size <= 1;

      if (!isShort || sameSuit) {
        if (uniqueRanks.size === nonJokers.length) {
          let bestStraightScore = -1;
          let bestOrderedIds = null;

          for (let start = 1; start <= 14 - len + 1; start++) {
            const end = start + len - 1;
            let fitsAll = true;
            const posMap = new Map();

            for (const c of nonJokers) {
              if (c.rank === 1) {
                const canLow = start <= 1 && 1 <= end && !posMap.has(1);
                const canHigh = start <= 14 && 14 <= end && !posMap.has(14);
                if (canHigh) {
                  posMap.set(14, c);
                } else if (canLow) {
                  posMap.set(1, c);
                } else {
                  fitsAll = false;
                  break;
                }
              } else if (c.rank >= start && c.rank <= end && !posMap.has(c.rank)) {
                posMap.set(c.rank, c);
              } else {
                fitsAll = false;
                break;
              }
            }

            if (fitsAll && posMap.size + jokerCount === len) {
              let windowScore = 0;
              const ordered = [];
              let jIdx = 0;
              for (let pos = start; pos <= end; pos++) {
                windowScore += cardRankValue(pos);
                if (posMap.has(pos)) ordered.push(posMap.get(pos).id);
                else ordered.push(jokers[jIdx++].id);
              }
              if (windowScore > bestStraightScore) {
                bestStraightScore = windowScore;
                bestOrderedIds = ordered;
              }
            }
          }

          if (bestStraightScore >= 0) {
            if (isShort) {
              straightCandidate = {
                valid: true,
                type: 'short_straight',
                name: MELD_NAMES.short_straight,
                score: bestStraightScore,
                canFirstRegister: true,
                isRoyalStraightFlush: false,
                orderedIds: bestOrderedIds,
                reasonKey: null,
                reasonParams: null,
                reason: null,
              };
            } else {
              const isRoyal =
                len === 5 &&
                jokerCount === 0 &&
                uniqueSuits.size === 1 &&
                uniqueRanks.has(10) &&
                uniqueRanks.has(11) &&
                uniqueRanks.has(12) &&
                uniqueRanks.has(13) &&
                uniqueRanks.has(1);

              straightCandidate = {
                valid: true,
                type: 'long_straight',
                name: isRoyal ? 'Royal SF' : MELD_NAMES.long_straight,
                score: bestStraightScore,
                canFirstRegister: true,
                isRoyalStraightFlush: isRoyal,
                orderedIds: bestOrderedIds,
                reasonKey: null,
                reasonParams: null,
                reason: null,
              };
            }
          }
        }
      } else if (isShort && !sameSuit && !threeCardCandidate) {
        return invalidResult('errShortSuit', '3~4장 스트레이트는 같은 문양이어야 합니다.');
      }
    }

    // If both 3 Card and S-Straight are possible (e.g., 1 real + 2 jokers), pick higher score
    if (threeCardCandidate && straightCandidate) {
      return straightCandidate.score > threeCardCandidate.score
        ? straightCandidate
        : threeCardCandidate;
    }
    if (threeCardCandidate) return threeCardCandidate;
    if (straightCandidate) return straightCandidate;

    // 7. Flush: 5 cards of the same suit (non-consecutive, since L-Straight/Royal SF take priority)
    if (len === 5 && nonJokers.length >= 1 && uniqueSuits.size === 1) {
      const usedRanks = new Set(nonJokers.map((c) => c.rank));
      let score = nonJokers.reduce((sum, c) => sum + cardRankValue(c.rank), 0);
      // Each joker fills the highest unused rank of that suit (K=13 down to 1)
      let remainingJokers = jokerCount;
      for (let r = 13; r >= 1 && remainingJokers > 0; r--) {
        if (!usedRanks.has(r)) {
          score += cardRankValue(r);
          usedRanks.add(r);
          remainingJokers--;
        }
      }
      return {
        valid: true,
        type: 'flush',
        name: MELD_NAMES.flush,
        score,
        canFirstRegister: true,
        isRoyalStraightFlush: false,
        orderedIds: null,
        reasonKey: null,
        reasonParams: null,
        reason: null,
      };
    }

    return invalidResult('errInvalidMeld', '허용된 족보 조건에 맞지 않습니다.');
  }

  function validateTurnEnd({ isRegistered, initialBoard, currentBoard, initialHand, currentHand }) {
    const nonEmptyCurrent = currentBoard.filter((g) => g.length > 0);
    const nonEmptyInitial = initialBoard.filter((g) => g.length > 0);

    const initialHandIds = new Set(initialHand.map((c) => c.id));
    const currentHandIds = new Set(currentHand.map((c) => c.id));

    for (const id of currentHandIds) {
      if (!initialHandIds.has(id)) {
        return {
          valid: false,
          errorKey: 'errNoBoardTake',
          error: '테이블 카드를 손패로 가져올 수 없습니다.',
        };
      }
    }

    if (initialHandIds.size - currentHandIds.size <= 0) {
      return {
        valid: false,
        errorKey: 'errNeedOneCard',
        error: '손패에서 최소 1장 이상 내야 합니다.',
      };
    }

    const initialBoardIds = new Set();
    for (const g of nonEmptyInitial) {
      for (const c of g) initialBoardIds.add(c.id);
    }
    const currentBoardIds = new Set();
    for (const g of nonEmptyCurrent) {
      for (const c of g) currentBoardIds.add(c.id);
    }
    for (const id of initialBoardIds) {
      if (!currentBoardIds.has(id)) {
        return {
          valid: false,
          errorKey: 'errBoardMissing',
          error: '기존 테이블 카드는 바닥에 남아있어야 합니다.',
        };
      }
    }

    const evaluated = nonEmptyCurrent.map((g) => ({ cards: g, eval: evaluateMeld(g) }));
    const invalidGroupIndex = evaluated.findIndex((item) => !item.eval.valid);
    if (invalidGroupIndex !== -1) {
      const bad = evaluated[invalidGroupIndex];
      return {
        valid: false,
        errorKey: 'errInvalidGroup',
        errorParams: { idx: invalidGroupIndex + 1, reasonKey: bad.eval.reasonKey, reason: bad.eval.reason },
        error: `테이블 ${invalidGroupIndex + 1}번 묶음이 유효하지 않습니다: ${bad.eval.reason}`,
      };
    }

    if (!isRegistered) {
      const serializeGroup = (g) => g.map((c) => c.id).sort().join(',');
      const remainingInitial = nonEmptyInitial.map(serializeGroup);
      const currentSerialized = nonEmptyCurrent.map(serializeGroup);

      const unmatchedCurrentIndices = new Set(currentSerialized.map((_, idx) => idx));
      for (const initKey of remainingInitial) {
        let foundIdx = -1;
        for (const idx of unmatchedCurrentIndices) {
          if (currentSerialized[idx] === initKey) {
            foundIdx = idx;
            break;
          }
        }
        if (foundIdx === -1) {
          return {
            valid: false,
            errorKey: 'errBeforeRegBoard',
            error: '첫 등록 전에는 기존 테이블 묶음을 수정할 수 없습니다.',
          };
        }
        unmatchedCurrentIndices.delete(foundIdx);
      }

      let newGroupsScore = 0;
      for (const idx of unmatchedCurrentIndices) {
        const item = evaluated[idx];
        if (!item.eval.canFirstRegister) {
          return {
            valid: false,
            errorKey: 'errFirstRegTwoCard',
            error: '첫 등록 시에는 2 Card를 사용할 수 없습니다.',
          };
        }
        newGroupsScore += item.eval.score;
      }

      if (newGroupsScore < 12) {
        return {
          valid: false,
          errorKey: 'errFirstRegPoints',
          errorParams: { pts: newGroupsScore },
          error: `첫 등록은 합계 12점 이상이어야 합니다. (현재 ${newGroupsScore}점)`,
        };
      }
    }

    const normalWin = currentHand.length === 0;
    const royalWin = evaluated.some((item) => item.eval.isRoyalStraightFlush);

    return {
      valid: true,
      error: null,
      nowRegistered: true,
      winType: normalWin ? 'normal' : royalWin ? 'royal_straight_flush' : null,
    };
  }

  function calculateHandScore(hand) {
    if (!Array.isArray(hand)) return 0;
    let sum = 0;
    for (const c of hand) {
      sum += c.isJoker ? 12 : cardRankValue(c.rank);
    }
    return sum;
  }

  return {
    SUITS,
    SUIT_SYMBOLS,
    SUIT_NAMES,
    MELD_NAMES,
    rankLabel,
    cardRankValue,
    calculateHandScore,
    createDeck,
    shuffleDeck,
    evaluateMeld,
    validateTurnEnd,
  };
});
