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
    short_straight: 'Short Straight',
    long_straight: 'Long Straight',
    full_house: 'Full House',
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
        deck.push({
          id: `${suit}_${rank}`,
          suit,
          rank,
          isJoker: false,
        });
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

  /**
   * Evaluate a group of cards against the 6 allowed melds.
   * Returns { valid, type, name, score, canFirstRegister, isRoyalStraightFlush, reason }
   */
  function evaluateMeld(cards) {
    if (!Array.isArray(cards) || cards.length < 2) {
      return {
        valid: false,
        type: null,
        name: '유효하지 않음',
        score: 0,
        canFirstRegister: false,
        isRoyalStraightFlush: false,
        reason: '최소 2장 이상의 카드가 필요합니다.',
      };
    }

    const jokers = cards.filter((c) => c.isJoker);
    const nonJokers = cards.filter((c) => !c.isJoker);
    const jokerCount = jokers.length;

    if (hasDuplicateRealCards(nonJokers)) {
      return {
        valid: false,
        type: null,
        name: '유효하지 않음',
        score: 0,
        canFirstRegister: false,
        isRoyalStraightFlush: false,
        reason: '중복된 카드가 있습니다.',
      };
    }

    const len = cards.length;

    // 1. 투카드 (Two Card): 2 cards, same rank (joker allowed with at least 1 real card)
    if (len === 2) {
      if (nonJokers.length === 0) {
        return {
          valid: false,
          type: null,
          name: '유효하지 않음',
          score: 0,
          canFirstRegister: false,
          isRoyalStraightFlush: false,
          reason: '조커만 2장으로는 투카드를 만들 수 없습니다.',
        };
      }
      if (nonJokers.length === 1 || nonJokers[0].rank === nonJokers[1].rank) {
        const val = cardRankValue(nonJokers[0].rank, true);
        return {
          valid: true,
          type: 'two_card',
          name: MELD_NAMES.two_card,
          score: val * 2,
          canFirstRegister: false,
          isRoyalStraightFlush: false,
          reason: null,
        };
      }
      return {
        valid: false,
        type: null,
        name: '유효하지 않음',
        score: 0,
        canFirstRegister: false,
        isRoyalStraightFlush: false,
        reason: '2장 조합은 같은 숫자여야 합니다(투카드).',
      };
    }

    // Helper: check if all nonJokers share the same rank
    const uniqueRanks = new Set(nonJokers.map((c) => c.rank));
    const uniqueSuits = new Set(nonJokers.map((c) => c.suit));

    // 2. 스리카드 (Three of a Kind): 3 cards, same rank (joker allowed)
    if (len === 3 && nonJokers.length >= 1 && uniqueRanks.size === 1) {
      const rank = nonJokers[0].rank;
      const val = cardRankValue(rank, true);
      return {
        valid: true,
        type: 'three_card',
        name: MELD_NAMES.three_card,
        score: val * 3,
        canFirstRegister: true,
        isRoyalStraightFlush: false,
        reason: null,
      };
    }

    // 3. 포카인드 (Four of a Kind): 4 cards, same rank, all distinct suits (joker allowed)
    if (len === 4 && nonJokers.length >= 1 && uniqueRanks.size === 1) {
      const rank = nonJokers[0].rank;
      const val = cardRankValue(rank, true);
      return {
        valid: true,
        type: 'four_card',
        name: MELD_NAMES.four_card,
        score: val * 4,
        canFirstRegister: true,
        isRoyalStraightFlush: false,
        reason: null,
      };
    }

    // 4. 풀하우스 (Full House): 5 cards = 3 of rank A + 2 of rank B (A !== B)
    if (len === 5 && uniqueRanks.size === 2) {
      const counts = {};
      for (const c of nonJokers) {
        counts[c.rank] = (counts[c.rank] || 0) + 1;
      }
      const ranks = Object.keys(counts).map(Number);
      const [r1, r2] = ranks;
      const c1 = counts[r1];
      const c2 = counts[r2];

      // Possible assignments: (r1=3, r2=2) or (r1=2, r2=3)
      // Since total real + jokers = 5, we just need c1 <= 3 && c2 <= 3 and at least one can be 3 and the other 2
      let bestScore = -1;
      if (c1 <= 3 && c2 <= 2) {
        const s = 3 * cardRankValue(r1, true) + 2 * cardRankValue(r2, true);
        if (s > bestScore) bestScore = s;
      }
      if (c1 <= 2 && c2 <= 3) {
        const s = 2 * cardRankValue(r1, true) + 3 * cardRankValue(r2, true);
        if (s > bestScore) bestScore = s;
      }

      if (bestScore >= 0) {
        return {
          valid: true,
          type: 'full_house',
          name: MELD_NAMES.full_house,
          score: bestScore,
          canFirstRegister: true,
          isRoyalStraightFlush: false,
          reason: null,
        };
      }
    }

    // 5 & 6. 스트레이트 (Short Straight: 3~4 same suit, Long Straight: 5+ any suit)
    if (len >= 3 && len <= 13) {
      // Short straight requires same suit for all nonJokers
      const isShort = len === 3 || len === 4;
      const sameSuit = uniqueSuits.size <= 1;

      if (!isShort || sameSuit) {
        // Check if nonJokers have duplicate ranks (cannot have two 5s in a straight)
        if (uniqueRanks.size === nonJokers.length) {
          // Try all consecutive windows [start, start + len - 1] within 1..14
          let bestStraightScore = -1;

          for (let start = 1; start <= 14 - len + 1; start++) {
            const end = start + len - 1;
            let fitsAll = true;
            const usedPositions = new Set();

            for (const c of nonJokers) {
              if (c.rank === 1) {
                // Ace can be 1 or 14, whichever fits in [start, end]
                const canLow = start <= 1 && 1 <= end && !usedPositions.has(1);
                const canHigh = start <= 14 && 14 <= end && !usedPositions.has(14);
                if (canHigh) {
                  usedPositions.add(14);
                } else if (canLow) {
                  usedPositions.add(1);
                } else {
                  fitsAll = false;
                  break;
                }
              } else {
                if (c.rank >= start && c.rank <= end && !usedPositions.has(c.rank)) {
                  usedPositions.add(c.rank);
                } else {
                  fitsAll = false;
                  break;
                }
              }
            }

            if (fitsAll && usedPositions.size + jokerCount === len) {
              // Sum of cardRankValue for start..end
              let windowScore = 0;
              for (let pos = start; pos <= end; pos++) {
                windowScore += cardRankValue(pos);
              }
              if (windowScore > bestStraightScore) {
                bestStraightScore = windowScore;
              }
            }
          }

          if (bestStraightScore >= 0) {
            if (isShort) {
              return {
                valid: true,
                type: 'short_straight',
                name: MELD_NAMES.short_straight,
                score: bestStraightScore,
                canFirstRegister: true,
                isRoyalStraightFlush: false,
                reason: null,
              };
            } else {
              // Long straight (5+ cards)
              const isRoyal =
                len === 5 &&
                jokerCount === 0 &&
                uniqueSuits.size === 1 &&
                uniqueRanks.has(10) &&
                uniqueRanks.has(11) &&
                uniqueRanks.has(12) &&
                uniqueRanks.has(13) &&
                uniqueRanks.has(1);

              return {
                valid: true,
                type: 'long_straight',
                name: isRoyal ? 'Royal Straight Flush' : MELD_NAMES.long_straight,
                score: bestStraightScore,
                canFirstRegister: true,
                isRoyalStraightFlush: isRoyal,
                reason: null,
              };
            }
          }
        }
      } else if (isShort && !sameSuit) {
        // Give helpful error if it would have been a straight with mixed suits
        return {
          valid: false,
          type: null,
          name: '유효하지 않음',
          score: 0,
          canFirstRegister: false,
          isRoyalStraightFlush: false,
          reason: '3~4장 스트레이트(숏 스트레이트)는 모두 같은 문양이어야 합니다.',
        };
      }
    }

    return {
      valid: false,
      type: null,
      name: '유효하지 않음',
      score: 0,
      canFirstRegister: false,
      isRoyalStraightFlush: false,
      reason: '허용된 6가지 족보 조건에 맞지 않습니다.',
    };
  }

  /**
   * Validate a player's turn end.
   * @param {Object} params
   * @param {boolean} params.isRegistered - Whether player already completed first registration before this turn
   * @param {Array<Array<Object>>} params.initialBoard - Board groups at start of turn
   * @param {Array<Array<Object>>} params.currentBoard - Board groups at end of turn
   * @param {Array<Object>} params.initialHand - Player hand at start of turn
   * @param {Array<Object>} params.currentHand - Player hand at end of turn
   */
  function validateTurnEnd({ isRegistered, initialBoard, currentBoard, initialHand, currentHand }) {
    const nonEmptyCurrent = currentBoard.filter((g) => g.length > 0);
    const nonEmptyInitial = initialBoard.filter((g) => g.length > 0);

    // Check hand cards played
    const initialHandIds = new Set(initialHand.map((c) => c.id));
    const currentHandIds = new Set(currentHand.map((c) => c.id));

    for (const id of currentHandIds) {
      if (!initialHandIds.has(id)) {
        return {
          valid: false,
          error: '바닥에 있던 카드를 손패로 가져올 수 없습니다.',
        };
      }
    }

    const playedCount = initialHandIds.size - currentHandIds.size;
    if (playedCount <= 0) {
      return {
        valid: false,
        error: '이번 턴에 손패에서 최소 1장 이상 내려놓아야 합니다. 낼 패가 없으면 카드를 뽑고 턴을 넘기세요.',
      };
    }

    // Check every table card from initialBoard is still on currentBoard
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
          error: '기존 바닥의 카드(조커 포함)는 반드시 바닥에 남아있어야 합니다.',
        };
      }
    }

    // Evaluate all current board groups
    const evaluated = nonEmptyCurrent.map((g) => ({
      cards: g,
      eval: evaluateMeld(g),
    }));

    const invalidGroupIndex = evaluated.findIndex((item) => !item.eval.valid);
    if (invalidGroupIndex !== -1) {
      const bad = evaluated[invalidGroupIndex];
      return {
        valid: false,
        error: `바닥 ${invalidGroupIndex + 1}번 그룹이 유효하지 않습니다: ${bad.eval.reason}`,
      };
    }

    // If not yet registered:
    // 1. Existing board groups must not have been modified
    // 2. Newly added groups must all have canFirstRegister === true
    // 3. Total score of newly added groups >= 15
    if (!isRegistered) {
      const serializeGroup = (g) => g.map((c) => c.id).sort().join(',');
      const remainingInitial = nonEmptyInitial.map(serializeGroup);
      const currentSerialized = nonEmptyCurrent.map(serializeGroup);

      // Match each initial group 1-to-1 in currentBoard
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
            error: '첫 등록 전에는 기존 바닥의 족보를 건드릴 수 없습니다.',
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
            error: `첫 등록 시에는 '${item.eval.name}'을(를) 사용할 수 없습니다. (투카드 제외 나머지 족보 가능)`,
          };
        }
        newGroupsScore += item.eval.score;
      }

      if (newGroupsScore < 12) {
        return {
          valid: false,
          error: `첫 등록은 합계 12점 이상이어야 합니다. (현재 ${newGroupsScore}점)`,
        };
      }
    }

    // Check win conditions
    const normalWin = currentHand.length === 0;
    const royalWin = evaluated.some((item) => item.eval.isRoyalStraightFlush);

    return {
      valid: true,
      error: null,
      nowRegistered: true,
      winType: normalWin ? 'normal' : royalWin ? 'royal_straight_flush' : null,
    };
  }

  return {
    SUITS,
    SUIT_SYMBOLS,
    SUIT_NAMES,
    MELD_NAMES,
    rankLabel,
    cardRankValue,
    createDeck,
    shuffleDeck,
    evaluateMeld,
    validateTurnEnd,
  };
});
