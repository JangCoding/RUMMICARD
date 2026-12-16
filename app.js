(function () {
  'use strict';

  const R = window.TrumiRules;

  const state = {
    playerCount: 2,
    players: [],
    deck: [],
    board: [],
    currentPlayerIndex: 0,
    turnCount: 1,
    turnSnapshot: null,
    turnHistory: [],
    selected: [], // [{ source: 'hand'|'board', groupIndex?: number, cardId: string }]
    dragCardIds: [],
    handSortPrimary: 'rank',
    handSortRankDir: 'asc',
    handSortSuitDir: 'asc',
    gameOver: false,
    isOnline: false,
    myPlayerIndex: 0,
    onlineRoomCode: '',
  };

  // DOM Elements
  const lobbyScreenEl = document.getElementById('lobbyScreen');
  const lobbyBgPatternEl = document.getElementById('lobbyBgPattern');
  const gameScreenEl = document.getElementById('gameScreen');
  const lobbyMainStepEl = document.getElementById('lobbyMainStep');
  const lobbyCountStepEl = document.getElementById('lobbyCountStep');
  const modeLocalBtn = document.getElementById('modeLocalBtn');
  const modeOnlineBtn = document.getElementById('modeOnlineBtn');
  const lobbyPlayBtn = document.getElementById('lobbyPlayBtn');
  const lobbyJoinBtn = document.getElementById('lobbyJoinBtn');
  const lobbyBackBtn = document.getElementById('lobbyBackBtn');
  const goLobbyBtn = document.getElementById('goLobbyBtn');

  const createRoomModal = document.getElementById('createRoomModal');
  const closeCreateRoomBtn = document.getElementById('closeCreateRoomBtn');
  const roomCodeDisplayEl = document.getElementById('roomCodeDisplay');
  const copyCodeBtn = document.getElementById('copyCodeBtn');
  const hostNicknameInput = document.getElementById('hostNicknameInput');
  const shareRoomBtn = document.getElementById('shareRoomBtn');
  const simJoinBtn = document.getElementById('simJoinBtn');
  const shareFeedbackEl = document.getElementById('shareFeedback');
  const roomPlayerSlotsEl = document.getElementById('roomPlayerSlots');
  const startOnlineGameBtn = document.getElementById('startOnlineGameBtn');

  const joinRoomModal = document.getElementById('joinRoomModal');
  const joinNicknameInput = document.getElementById('joinNicknameInput');
  const cancelJoinBtn = document.getElementById('cancelJoinBtn');
  const joinRoomInput = document.getElementById('joinRoomInput');
  const joinRoomFeedbackEl = document.getElementById('joinRoomFeedback');
  const confirmJoinBtn = document.getElementById('confirmJoinBtn');

  const playersBarEl = document.getElementById('playersBar');
  const deckCountLabelEl = document.getElementById('deckCountLabel');
  const infoBtn = document.getElementById('infoBtn');
  const infoPopoverEl = document.getElementById('infoPopover');
  const boardGroupsEl = document.getElementById('boardGroups');
  const turnWaitBadgeEl = document.getElementById('turnWaitBadge');
  const playGroupBtn = document.getElementById('playGroupBtn');
  const returnToHandBtn = document.getElementById('returnToHandBtn');
  const resetTurnBtn = document.getElementById('resetTurnBtn');
  const endTurnBtn = document.getElementById('endTurnBtn');
  const menuToggleBtn = document.getElementById('menuToggleBtn');
  const menuPanel = document.getElementById('menuPanel');
  const handAreaEl = document.querySelector('.hand-area');
  const handOwnerTitleEl = document.getElementById('handOwnerTitle');
  const handRegBadgeEl = document.getElementById('handRegBadge');
  const playerHandEl = document.getElementById('playerHand');
  const dosModeBtn = document.getElementById('dosModeBtn');
  const compactBtn = document.getElementById('compactBtn');
  const sortRankBtn = document.getElementById('sortRankBtn');
  const sortSuitBtn = document.getElementById('sortSuitBtn');
  const rulesBtn = document.getElementById('rulesBtn');
  const rulesModal = document.getElementById('rulesModal');
  const closeRulesBtn = document.getElementById('closeRulesBtn');
  const winModal = document.getElementById('winModal');
  const winTitleEl = document.getElementById('winTitle');
  const playAgainBtn = document.getElementById('playAgainBtn');
  const meldReasonPopupEl = document.getElementById('meldReasonPopup');

  function cloneCards(cards) {
    return cards.map((c) => ({ ...c }));
  }

  function cloneBoard(board) {
    return board.map((g) => cloneCards(g));
  }

  let lastInfoMessage = '';
  let infoTimer = null;
  let reasonTimer = null;

  function showBanner(msg, type = 'info') {
    if (!msg) {
      return;
    }
    lastInfoMessage = msg;
    infoPopoverEl.textContent = msg;
    infoBtn.classList.toggle('has-alert', type === 'error');
  }

  function startNewGame(playerCount, { online = false, roomCode = '', myIndex = 0 } = {}) {
    state.isOnline = online;
    state.onlineRoomCode = roomCode;
    state.myPlayerIndex = myIndex;
    state.playerCount = playerCount;
    const deck = R.shuffleDeck(R.createDeck());
    const startCards = playerCount === 4 ? 7 : 10;

    state.players = [];
    for (let i = 0; i < playerCount; i++) {
      const hand = deck.splice(0, startCards);
      sortCardsList(hand);
      state.players.push({
        id: i + 1,
        name: `${i + 1}P`,
        hand,
        registered: false,
      });
    }

    state.deck = deck;
    state.board = [];
    state.currentPlayerIndex = 0;
    state.turnCount = 1;
    state.selected = [];
    state.gameOver = false;

    winModal.classList.add('hidden');
    saveTurnSnapshot();
    showBanner(`${playerCount}인 시작 (${startCards}장)`, 'info');
    render();
  }

  function isMyTurn() {
    return !state.isOnline || state.currentPlayerIndex === state.myPlayerIndex;
  }

  function getViewingPlayer() {
    return state.isOnline
      ? state.players[state.myPlayerIndex]
      : state.players[state.currentPlayerIndex];
  }

  function saveTurnSnapshot() {
    const player = getViewingPlayer();
    if (!player) return;
    state.turnHistory = [];
    state.turnSnapshot = {
      board: cloneBoard(state.board),
      hand: cloneCards(player.hand),
      initialHandIds: new Set(player.hand.map((c) => c.id)),
      initialBoardGroupKeys: new Set(
        state.board.filter((g) => g.length > 0).map((g) => g.map((c) => c.id).sort().join(','))
      ),
    };
  }

  function pushTurnHistory() {
    const player = getCurrentPlayer();
    state.turnHistory.push({
      board: cloneBoard(state.board),
      hand: cloneCards(player.hand),
    });
  }

  function getCurrentPlayer() {
    return state.players[state.currentPlayerIndex];
  }

  function isSelected(source, cardId) {
    return state.selected.some((s) => s.source === source && s.cardId === cardId);
  }

  function toggleSelect(source, cardId, groupIndex = null) {
    if (state.gameOver || !isMyTurn()) return;
    const player = getCurrentPlayer();

    if (source === 'board' && !player.registered) {
      const playedThisTurn = state.turnSnapshot.initialHandIds.has(cardId);
      if (!playedThisTurn) {
        showBanner('첫 등록 전에는 기존 바닥에 있던 카드를 옮길 수 없습니다.', 'error');
        return;
      }
    }

    const idx = state.selected.findIndex((s) => s.cardId === cardId);
    if (idx !== -1) {
      state.selected.splice(idx, 1);
    } else {
      state.selected.push({ source, groupIndex, cardId });
    }
    showBanner(null);
    render();
  }

  function extractCardsByIds(cardIds, targetGroup = null) {
    const player = getCurrentPlayer();
    const extracted = [];
    const idSet = new Set(cardIds);

    // From hand
    const remainingHand = [];
    for (const c of player.hand) {
      if (idSet.has(c.id)) {
        extracted.push(c);
      } else {
        remainingHand.push(c);
      }
    }
    player.hand = remainingHand;

    // From board
    const newBoard = [];
    let updatedTargetGroup = null;
    for (const group of state.board) {
      const rem = [];
      for (const c of group) {
        if (idSet.has(c.id)) {
          extracted.push(c);
        } else {
          rem.push(c);
        }
      }
      if (group === targetGroup) {
        updatedTargetGroup = rem;
        newBoard.push(rem);
      } else if (rem.length > 0) {
        sortGroupCards(rem);
        newBoard.push(rem);
      }
    }
    state.board = newBoard;
    state.selected = [];
    state.dragCardIds = [];
    return { extracted, updatedTargetGroup };
  }

  function moveIdsToNewGroup(cardIds) {
    if (!cardIds || cardIds.length === 0 || state.gameOver) return;
    pushTurnHistory();
    const { extracted } = extractCardsByIds(cardIds);
    if (extracted.length === 0) {
      state.turnHistory.pop();
      return;
    }
    sortGroupCards(extracted);
    state.board.push(extracted);
    showBanner(null);
    render();
  }

  function moveIdsToGroup(cardIds, targetGroupIndex) {
    if (!cardIds || cardIds.length === 0 || state.gameOver) return;
    const player = getCurrentPlayer();
    const targetGroup = state.board[targetGroupIndex];
    if (!targetGroup) return;

    if (!player.registered) {
      const hasInitialBoardCard = targetGroup.some(
        (c) => !state.turnSnapshot.initialHandIds.has(c.id)
      );
      if (hasInitialBoardCard) {
        showBanner('첫 등록 전에는 기존 바닥 그룹에 카드를 추가할 수 없습니다.', 'error');
        return;
      }
    }

    pushTurnHistory();
    const { extracted, updatedTargetGroup } = extractCardsByIds(cardIds, targetGroup);
    if (extracted.length === 0) {
      state.turnHistory.pop();
      return;
    }
    if (updatedTargetGroup) {
      updatedTargetGroup.push(...extracted);
      sortGroupCards(updatedTargetGroup);
    } else {
      sortGroupCards(extracted);
      state.board.push(extracted);
    }
    state.board = state.board.filter((g) => g.length > 0);
    showBanner(null);
    render();
  }

  function returnIdsToHand(cardIds) {
    if (!cardIds || cardIds.length === 0 || state.gameOver) return;
    const allReturnable = cardIds.every((id) => state.turnSnapshot.initialHandIds.has(id));
    if (!allReturnable) {
      showBanner('이번 턴에 손패에서 낸 카드만 손패로 되돌릴 수 있습니다.', 'error');
      return;
    }
    pushTurnHistory();
    const { extracted } = extractCardsByIds(cardIds);
    if (extracted.length === 0) {
      state.turnHistory.pop();
      return;
    }
    const hand = getCurrentPlayer().hand;
    hand.push(...extracted);
    sortCardsList(hand);
    showBanner(null);
    render();
  }

  function handlePlayGroup() {
    moveIdsToNewGroup(state.selected.map((s) => s.cardId));
  }

  function handleReturnToHand() {
    if (state.gameOver || state.turnHistory.length === 0) return;
    const prev = state.turnHistory.pop();
    const player = getCurrentPlayer();
    state.board = prev.board;
    player.hand = prev.hand;
    state.selected = [];
    showBanner(null);
    render();
  }

  function handleResetTurn() {
    if (state.gameOver) return;
    const player = getCurrentPlayer();
    state.board = cloneBoard(state.turnSnapshot.board);
    player.hand = cloneCards(state.turnSnapshot.hand);
    state.turnHistory = [];
    state.selected = [];
    showBanner(`${player.name} Reset`, 'info');
    render();
  }

  function handleDrawAndPass(prefixReason = null) {
    if (state.gameOver) return;
    const player = getCurrentPlayer();
    // Revert any uncommitted board changes first
    state.board = cloneBoard(state.turnSnapshot.board);
    player.hand = cloneCards(state.turnSnapshot.hand);
    state.selected = [];

    if (state.deck.length > 0) {
      const drawn = state.deck.shift();
      player.hand.push(drawn);
      sortCardsList(player.hand);
    }

    const pLabel = formatPlayerLabel(player);
    const msg = prefixReason ? `${prefixReason} (${pLabel} Pass)` : `${pLabel} Pass`;
    advanceTurn(msg, prefixReason ? 'error' : 'info');
    if (state.isOnline) {
      pushOnlineGameState(msg, prefixReason ? 'error' : 'info', null);
    }
  }

  function formatGroupShort(group) {
    const ev = R.evaluateMeld(group);
    if (!ev.valid) return '?';
    if (ev.isRoyalStraightFlush) return 'Royal-SF';

    const nonJoker = group.find((c) => !c.isJoker);
    const rankStr = nonJoker ? R.rankLabel(nonJoker.rank) : 'JK';

    switch (ev.type) {
      case 'two_card':
        return `${rankStr} 2 Card`;
      case 'three_card':
        return `${rankStr} 3 Card`;
      case 'four_card':
        return `${rankStr} 4 Card`;
      case 'short_straight':
        return 'S-Straight';
      case 'long_straight':
        return 'L-Straight';
      case 'full_house':
        return 'Full House';
      default:
        return ev.name;
    }
  }

  function updateWinModalReplayBtn() {
    if (state.isOnline && !isRoomHost) {
      playAgainBtn.disabled = true;
      playAgainBtn.textContent = 'Waiting . . .';
    } else {
      playAgainBtn.disabled = false;
      playAgainBtn.textContent = 'REPLAY';
    }
  }

  function handleEndTurn() {
    if (state.gameOver) return;
    const player = getCurrentPlayer();
    const playedCount = state.turnSnapshot.initialHandIds.size - player.hand.length;

    // If no card was played from hand, draw 1 card and pass turn
    if (playedCount <= 0) {
      handleDrawAndPass();
      return;
    }

    const result = R.validateTurnEnd({
      isRegistered: player.registered,
      initialBoard: state.turnSnapshot.board,
      currentBoard: state.board,
      initialHand: state.turnSnapshot.hand,
      currentHand: player.hand,
    });

    if (!result.valid) {
      handleDrawAndPass(result.error);
      return;
    }

    const wasRegistered = player.registered;
    player.registered = true;
    state.board = state.board.filter((g) => g.length > 0);
    state.selected = [];

    const pLabel = formatPlayerLabel(player);
    if (result.winType) {
      state.gameOver = true;
      render();
      const winTitle =
        result.winType === 'royal_straight_flush'
          ? `${pLabel} 로열 스트레이트 플러시 승리! (총 ${state.turnCount}턴)`
          : `${pLabel} 승리! (총 ${state.turnCount}턴)`;
      winTitleEl.textContent = winTitle;
      updateWinModalReplayBtn();
      winModal.classList.remove('hidden');
      if (state.isOnline) {
        pushOnlineGameState(winTitle, 'success', {
          winnerName: pLabel,
          winType: result.winType,
          turnCount: state.turnCount,
          title: winTitle,
        });
      }
      return;
    }

    const touchedGroups = state.board.filter((g) =>
      g.some((c) => state.turnSnapshot.initialHandIds.has(c.id))
    );
    const summary = touchedGroups.map(formatGroupShort).join(' / ');
    const actionLabel = wasRegistered ? 'Play' : '등록';
    const msg = summary ? `${pLabel} ${actionLabel} (${summary})` : `${pLabel} ${actionLabel}`;
    advanceTurn(msg);
    if (state.isOnline) {
      pushOnlineGameState(msg, 'success', null);
    }
  }

  function openInfoPopover() {
    if (!lastInfoMessage) return;
    infoPopoverEl.textContent = lastInfoMessage;
    infoPopoverEl.classList.remove('hidden');
    infoBtn.classList.remove('has-alert');
    if (infoTimer) clearTimeout(infoTimer);
    infoTimer = setTimeout(() => {
      infoPopoverEl.classList.add('hidden');
      infoTimer = null;
    }, 3000);
  }

  function advanceTurn(message, bannerType = 'success') {
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    state.turnCount += 1;
    saveTurnSnapshot();
    showBanner(message, bannerType);
    render();
    openInfoPopover();
  }

  function sortCardsList(
    cards,
    primary = state.handSortPrimary,
    rankDir = state.handSortRankDir,
    suitDir = state.handSortSuitDir
  ) {
    const rMult = rankDir === 'asc' ? 1 : -1;
    const sMult = suitDir === 'asc' ? 1 : -1;
    cards.sort((a, b) => {
      if (a.isJoker && !b.isJoker) return 1;
      if (!a.isJoker && b.isJoker) return -1;
      if (a.isJoker && b.isJoker) return 0;
      const rDiff = (a.rank - b.rank) * rMult;
      const sDiff = (R.SUITS.indexOf(a.suit) - R.SUITS.indexOf(b.suit)) * sMult;
      if (primary === 'rank') {
        return rDiff !== 0 ? rDiff : sDiff;
      } else {
        return sDiff !== 0 ? sDiff : rDiff;
      }
    });
  }

  function sortGroupCards(group) {
    if (!group || group.length <= 1) return;
    const evalRes = R.evaluateMeld(group);
    if (evalRes.valid && (evalRes.type === 'short_straight' || evalRes.type === 'long_straight')) {
      const len = group.length;
      const nonJokers = group.filter((c) => !c.isJoker);
      const jokers = group.filter((c) => c.isJoker);
      // Find highest-scoring valid window [start, start + len - 1]
      for (let start = 14 - len + 1; start >= 1; start--) {
        const end = start + len - 1;
        const posMap = new Map();
        let ok = true;
        for (const c of nonJokers) {
          if (c.rank === 1) {
            if (14 >= start && 14 <= end && !posMap.has(14)) posMap.set(14, c);
            else if (1 >= start && 1 <= end && !posMap.has(1)) posMap.set(1, c);
            else { ok = false; break; }
          } else if (c.rank >= start && c.rank <= end && !posMap.has(c.rank)) {
            posMap.set(c.rank, c);
          } else { ok = false; break; }
        }
        if (ok && posMap.size + jokers.length === len) {
          const ordered = [];
          let jIdx = 0;
          for (let r = start; r <= end; r++) {
            if (posMap.has(r)) ordered.push(posMap.get(r));
            else ordered.push(jokers[jIdx++]);
          }
          group.splice(0, group.length, ...ordered);
          return;
        }
      }
    }
    sortCardsList(group, 'rank', 'asc', 'asc');
  }

  function sortGroup(groupIndex) {
    const group = state.board[groupIndex];
    if (!group) return;
    sortGroupCards(group);
    render();
  }

  function sortHand(mode) {
    if (state.handSortPrimary === mode) {
      if (mode === 'rank') {
        state.handSortRankDir = state.handSortRankDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.handSortSuitDir = state.handSortSuitDir === 'asc' ? 'desc' : 'asc';
      }
    } else {
      state.handSortPrimary = mode;
    }
    sortCardsList(getCurrentPlayer().hand);
    render();
  }

  function renderSortButtons() {
    const rankArrow = state.handSortRankDir === 'desc' ? '▼' : '▲';
    const suitArrow = state.handSortSuitDir === 'desc' ? '▼' : '▲';
    sortRankBtn.textContent = `# ${rankArrow}`;
    sortSuitBtn.textContent = `♠ ${suitArrow}`;

    if (state.handSortPrimary === 'rank') {
      sortRankBtn.className = 'btn btn-sm btn-sort-active';
      sortSuitBtn.className = 'btn btn-sm btn-outline';
    } else {
      sortRankBtn.className = 'btn btn-sm btn-outline';
      sortSuitBtn.className = 'btn btn-sm btn-sort-active';
    }
  }

  function createCardElement(card, { source, groupIndex = null, mini = false } = {}) {
    const el = document.createElement('div');
    const suitClass = card.isJoker ? 'suit-JOKER' : `suit-${card.suit}`;
    el.className = `card ${suitClass}`;
    if (mini) el.classList.add('mini');

    if (!mini && source && isSelected(source, card.id)) {
      el.classList.add('selected');
    }

    if (
      !mini &&
      source === 'board' &&
      state.turnSnapshot &&
      state.turnSnapshot.initialHandIds.has(card.id)
    ) {
      el.classList.add('from-hand-this-turn');
    }

    const top = document.createElement('div');
    top.className = 'card-top';
    top.textContent = card.isJoker ? 'JK' : R.rankLabel(card.rank);

    const center = document.createElement('div');
    center.className = 'card-center';
    center.textContent = card.isJoker ? '★' : R.SUIT_SYMBOLS[card.suit];

    const bottom = document.createElement('div');
    bottom.className = 'card-bottom';
    bottom.textContent = card.isJoker ? 'JOKER' : R.SUIT_SYMBOLS[card.suit];

    el.appendChild(top);
    el.appendChild(center);
    el.appendChild(bottom);

    if (!mini && source) {
      el.addEventListener('click', () => toggleSelect(source, card.id, groupIndex));

      if (!state.gameOver && isMyTurn()) {
        el.draggable = true;
        el.addEventListener('dragstart', (e) => {
          const player = getCurrentPlayer();
          if (
            source === 'board' &&
            !player.registered &&
            !state.turnSnapshot.initialHandIds.has(card.id)
          ) {
            e.preventDefault();
            showBanner('첫 등록 전에는 기존 바닥에 있던 카드를 옮길 수 없습니다.', 'error');
            return;
          }
          // If dragging one of the selected cards, drag all selected cards together
          if (isSelected(source, card.id) && state.selected.length > 1) {
            state.dragCardIds = state.selected.map((s) => s.cardId);
          } else {
            state.dragCardIds = [card.id];
          }
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', card.id);
        });
        el.addEventListener('dragend', () => {
          state.dragCardIds = [];
          document.querySelectorAll('.drag-over').forEach((node) => {
            node.classList.remove('drag-over');
          });
        });

        // Touch drag & drop for mobile / DevTools mobile mode
        el.addEventListener(
          'touchstart',
          (e) => {
            if (!e.touches || e.touches.length !== 1 || state.gameOver) return;
            const t = e.touches[0];
            startTouchDragCandidate(el, source, card.id, t.clientX, t.clientY);
          },
          { passive: true }
        );
      }
    }

    return el;
  }

  function renderPlayersBar() {
    playersBarEl.innerHTML = '';
    state.players.forEach((p, idx) => {
      const pill = document.createElement('div');
      const regClass = p.registered ? 'registered' : 'unregistered';
      const activeClass = idx === state.currentPlayerIndex ? 'active' : '';
      pill.className = `player-pill ${regClass} ${activeClass}`.trim();

      const nameEl = document.createElement('strong');
      nameEl.textContent = p.name;

      const countEl = document.createElement('span');
      countEl.textContent = `${p.hand.length}장`;

      pill.appendChild(nameEl);
      pill.appendChild(countEl);
      playersBarEl.appendChild(pill);
    });

    deckCountLabelEl.textContent = `( 남은 카드 : ${state.deck.length} 장 )`;
  }

  function getGroupBoardStatus(group, player) {
    const evalRes = R.evaluateMeld(group);
    if (!evalRes.valid) {
      return { isRed: true, evalRes, reason: evalRes.reason };
    }
    if (!player.registered) {
      const playedThisTurn = group.some((c) => state.turnSnapshot.initialHandIds.has(c.id));
      if (playedThisTurn && !evalRes.canFirstRegister) {
        return {
          isRed: true,
          evalRes,
          reason: `첫 등록 시에는 ${evalRes.name}을(를) 사용할 수 없습니다.`,
        };
      }
    }
    return { isRed: false, evalRes, reason: null };
  }

  function showReasonPopup(reason, anchorEl = null) {
    if (!reason) return;
    meldReasonPopupEl.textContent = reason;
    meldReasonPopupEl.classList.remove('hidden');

    if (anchorEl) {
      const rect = anchorEl.getBoundingClientRect();
      const popRect = meldReasonPopupEl.getBoundingClientRect();
      let left = rect.left + rect.width / 2 - popRect.width / 2;
      left = Math.max(8, Math.min(left, window.innerWidth - popRect.width - 8));
      let top = rect.top - popRect.height - 8;
      if (top < 8) {
        top = rect.bottom + 8;
      }
      meldReasonPopupEl.style.left = `${left}px`;
      meldReasonPopupEl.style.top = `${top}px`;
    }

    if (reasonTimer) clearTimeout(reasonTimer);
    reasonTimer = setTimeout(hideReasonPopup, 3000);
  }

  function hideReasonPopup() {
    if (reasonTimer) {
      clearTimeout(reasonTimer);
      reasonTimer = null;
    }
    meldReasonPopupEl.classList.add('hidden');
    meldReasonPopupEl.textContent = '';
  }

  function renderBoard() {
    boardGroupsEl.innerHTML = '';
    if (state.board.length === 0) {
      return;
    }

    const player = getCurrentPlayer();
    state.board.forEach((group, gIdx) => {
      const { isRed, evalRes, reason } = getGroupBoardStatus(group, player);
      const groupEl = document.createElement('div');
      groupEl.className = 'meld-group';
      groupEl.dataset.groupIndex = String(gIdx);
      if (isRed) groupEl.classList.add('invalid');
      if (evalRes.isRoyalStraightFlush) groupEl.classList.add('royal');

      const header = document.createElement('div');
      header.className = 'meld-group-header';

      const badge = document.createElement('span');
      const isCornerAlert = !evalRes.valid;
      const playedThisTurn = group.some((c) => state.turnSnapshot.initialHandIds.has(c.id));
      const showScore = !player.registered && playedThisTurn;
      const meldLabel = showScore ? `${evalRes.name} · ${evalRes.score}점` : evalRes.name;

      if (evalRes.isRoyalStraightFlush) {
        badge.className = 'badge badge-royal';
        badge.textContent = `${evalRes.name} (즉시 승리!)`;
      } else if (isRed && evalRes.valid) {
        badge.className = 'badge badge-bad';
        badge.textContent = meldLabel;
      } else if (evalRes.valid) {
        badge.className = `badge ${evalRes.canFirstRegister ? 'badge-ok' : 'badge-info'}`;
        badge.textContent = meldLabel;
      } else {
        badge.className = 'badge badge-bad badge-corner-alert';
        badge.textContent = '!';
        badge.title = reason || '';
      }

      if (isCornerAlert) {
        groupEl.appendChild(badge);
      } else {
        const actions = document.createElement('div');
        actions.className = 'meld-group-actions';
        header.appendChild(badge);
        header.appendChild(actions);
        groupEl.appendChild(header);
      }

      const cardsWrap = document.createElement('div');
      cardsWrap.className = 'meld-cards';
      group.forEach((c) => {
        cardsWrap.appendChild(createCardElement(c, { source: 'board', groupIndex: gIdx }));
      });

      groupEl.appendChild(cardsWrap);

      // Tap group header to add selected cards (handy on mobile where drag-drop isn't native)
      header.addEventListener('click', () => {
        if (state.selected.length > 0 && !state.gameOver && isMyTurn()) {
          moveIdsToGroup(
            state.selected.map((s) => s.cardId),
            gIdx
          );
        }
      });

      groupEl.addEventListener('dragover', (e) => {
        if (state.dragCardIds.length === 0 || state.gameOver) return;
        e.preventDefault();
        e.stopPropagation();
        groupEl.classList.add('drag-over');
      });
      groupEl.addEventListener('dragleave', () => {
        groupEl.classList.remove('drag-over');
      });
      groupEl.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        groupEl.classList.remove('drag-over');
        if (state.dragCardIds.length > 0) {
          moveIdsToGroup(state.dragCardIds.slice(), gIdx);
        }
      });

      if (isRed && reason) {
        badge.style.cursor = 'pointer';
        badge.addEventListener('click', (e) => {
          e.stopPropagation();
          showReasonPopup(reason, groupEl);
        });
        groupEl.addEventListener('click', (e) => {
          if (state.selected.length > 0) return;
          if (e.target.closest('.card')) return;
          e.stopPropagation();
          showReasonPopup(reason, groupEl);
        });
      }

      boardGroupsEl.appendChild(groupEl);
    });
  }

  function renderActionBar() {
    const count = state.selected.length;
    const myTurn = isMyTurn();
    playGroupBtn.disabled = count === 0 || state.gameOver || !myTurn;
    returnToHandBtn.disabled = state.turnHistory.length === 0 || state.gameOver || !myTurn;

    const player = getCurrentPlayer();
    const hasRedGroup = state.board.some((g) => getGroupBoardStatus(g, player).isRed);

    endTurnBtn.textContent = 'PASS';
    endTurnBtn.className = 'btn btn-success';
    endTurnBtn.disabled = state.gameOver || hasRedGroup || !myTurn;
    resetTurnBtn.disabled = state.gameOver || !myTurn;
  }

  function formatPlayerLabel(player) {
    if (!player) return '';
    return player.nickname ? `${player.name}[${player.nickname}]` : player.name;
  }

  function renderHand() {
    const player = getViewingPlayer();
    if (!player) return;
    const label = formatPlayerLabel(player);
    handOwnerTitleEl.textContent = state.isOnline && !isMyTurn() ? `${label} (Wait)` : label;
    if (player.registered) {
      handRegBadgeEl.className = 'badge hidden';
      handRegBadgeEl.textContent = '';
    } else {
      handRegBadgeEl.className = 'badge badge-wait';
      handRegBadgeEl.textContent = '미등록';
    }

    playerHandEl.innerHTML = '';
    player.hand.forEach((c) => {
      playerHandEl.appendChild(createCardElement(c, { source: 'hand' }));
    });
  }

  function render() {
    renderPlayersBar();
    renderBoard();
    renderActionBar();
    renderSortButtons();
    renderHand();

    if (state.isOnline && !isMyTurn() && !state.gameOver) {
      const active = getCurrentPlayer();
      const nick = active && active.nickname ? `[${active.nickname}]` : '';
      turnWaitBadgeEl.textContent = `${active ? active.name : ''}${nick}\n플레이 중 . .`;
      turnWaitBadgeEl.classList.remove('hidden');
    } else {
      turnWaitBadgeEl.classList.add('hidden');
    }
  }

  // Hamburger menu
  menuToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menuPanel.classList.toggle('hidden');
  });

  infoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!lastInfoMessage) return;
    if (infoPopoverEl.classList.contains('hidden')) {
      openInfoPopover();
    } else {
      infoPopoverEl.classList.add('hidden');
      if (infoTimer) {
        clearTimeout(infoTimer);
        infoTimer = null;
      }
    }
  });

  document.addEventListener('click', (e) => {
    if (!menuPanel.classList.contains('hidden') && !menuPanel.contains(e.target) && e.target !== menuToggleBtn) {
      menuPanel.classList.add('hidden');
    }
    if (!infoPopoverEl.classList.contains('hidden') && e.target !== infoBtn && !infoPopoverEl.contains(e.target)) {
      infoPopoverEl.classList.add('hidden');
    }
    if (!meldReasonPopupEl.classList.contains('hidden')) {
      hideReasonPopup();
    }
  });

  // Event Listeners
  dosModeBtn.addEventListener('click', () => {
    document.body.classList.toggle('dos-mode');
  });

  compactBtn.addEventListener('click', () => {
    const isCompact = document.body.classList.toggle('compact-cards');
    compactBtn.className = isCompact
      ? 'btn btn-sm btn-sort-active compact-btn'
      : 'btn btn-sm btn-outline compact-btn';
  });

  playGroupBtn.addEventListener('click', handlePlayGroup);
  returnToHandBtn.addEventListener('click', handleReturnToHand);

  resetTurnBtn.addEventListener('click', handleResetTurn);
  endTurnBtn.addEventListener('click', handleEndTurn);

  // Drag & drop onto empty board (creates new group)
  boardGroupsEl.addEventListener('dragover', (e) => {
    if (state.dragCardIds.length === 0 || state.gameOver) return;
    e.preventDefault();
    boardGroupsEl.classList.add('drag-over');
  });
  boardGroupsEl.addEventListener('dragleave', (e) => {
    if (e.target === boardGroupsEl) {
      boardGroupsEl.classList.remove('drag-over');
    }
  });
  boardGroupsEl.addEventListener('drop', (e) => {
    e.preventDefault();
    boardGroupsEl.classList.remove('drag-over');
    if (state.dragCardIds.length > 0) {
      moveIdsToNewGroup(state.dragCardIds.slice());
    }
  });

  // Drag & drop back to player hand (returns cards played this turn)
  handAreaEl.addEventListener('dragover', (e) => {
    if (state.dragCardIds.length === 0 || state.gameOver) return;
    const allFromHand = state.dragCardIds.every((id) => state.turnSnapshot.initialHandIds.has(id));
    if (!allFromHand) return;
    e.preventDefault();
    handAreaEl.classList.add('drag-over');
  });
  handAreaEl.addEventListener('dragleave', () => {
    handAreaEl.classList.remove('drag-over');
  });
  handAreaEl.addEventListener('drop', (e) => {
    e.preventDefault();
    handAreaEl.classList.remove('drag-over');
    if (state.dragCardIds.length > 0) {
      returnIdsToHand(state.dragCardIds.slice());
    }
  });

  sortRankBtn.addEventListener('click', () => sortHand('rank'));
  sortSuitBtn.addEventListener('click', () => sortHand('suit'));

  rulesBtn.addEventListener('click', () => {
    menuPanel.classList.add('hidden');
    rulesModal.classList.remove('hidden');
  });
  closeRulesBtn.addEventListener('click', () => rulesModal.classList.add('hidden'));
  rulesModal.addEventListener('click', (e) => {
    if (e.target === rulesModal) rulesModal.classList.add('hidden');
  });

  playAgainBtn.addEventListener('click', async () => {
    if (state.isOnline) {
      if (!isRoomHost || !window.RummiOnline) return;
      const playerCount = state.players.length;
      const deck = R.shuffleDeck(R.createDeck());
      const startCards = playerCount === 4 ? 7 : 10;
      const players = state.players.map((p, i) => {
        const hand = deck.splice(0, startCards);
        sortCardsList(hand);
        return {
          id: i + 1,
          name: `${i + 1}P`,
          nickname: p.nickname || '',
          hand,
          registered: false,
        };
      });
      await window.RummiOnline.startOnlineGame(state.onlineRoomCode, {
        deck,
        board: [],
        players,
        currentPlayerIndex: 0,
        turnCount: 1,
        lastMessage: `${playerCount}인 재시작 (${startCards}장)`,
        lastMessageType: 'info',
        winInfo: null,
      });
    } else {
      startNewGame(state.playerCount);
    }
  });

  // Touch Drag & Drop engine (mobile / DevTools mobile emulation)
  let touchDrag = null;

  function startTouchDragCandidate(cardEl, source, cardId, startX, startY) {
    touchDrag = {
      cardEl,
      source,
      cardId,
      startX,
      startY,
      active: false,
      ghostEl: null,
      cardIds: [],
    };
  }

  function clearDragOverHighlights() {
    document.querySelectorAll('.drag-over').forEach((node) => {
      node.classList.remove('drag-over');
    });
  }

  document.addEventListener(
    'touchmove',
    (e) => {
      if (!touchDrag || !e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - touchDrag.startX;
      const dy = t.clientY - touchDrag.startY;

      if (!touchDrag.active) {
        if (Math.hypot(dx, dy) < 8) return;

        const player = getCurrentPlayer();
        if (
          touchDrag.source === 'board' &&
          !player.registered &&
          !state.turnSnapshot.initialHandIds.has(touchDrag.cardId)
        ) {
          touchDrag = null;
          showBanner('첫 등록 전에는 기존 바닥에 있던 카드를 옮길 수 없습니다.', 'error');
          return;
        }

        touchDrag.active = true;
        if (isSelected(touchDrag.source, touchDrag.cardId) && state.selected.length > 1) {
          touchDrag.cardIds = state.selected.map((s) => s.cardId);
        } else {
          touchDrag.cardIds = [touchDrag.cardId];
        }

        const rect = touchDrag.cardEl.getBoundingClientRect();
        const ghost = touchDrag.cardEl.cloneNode(true);
        ghost.classList.add('touch-drag-ghost');
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        ghost.style.left = `${t.clientX - rect.width / 2}px`;
        ghost.style.top = `${t.clientY - rect.height / 2}px`;
        document.body.appendChild(ghost);
        touchDrag.ghostEl = ghost;
        touchDrag.halfW = rect.width / 2;
        touchDrag.halfH = rect.height / 2;
      }

      e.preventDefault();
      if (touchDrag.ghostEl) {
        touchDrag.ghostEl.style.left = `${t.clientX - touchDrag.halfW}px`;
        touchDrag.ghostEl.style.top = `${t.clientY - touchDrag.halfH}px`;
      }

      clearDragOverHighlights();
      const target = document.elementFromPoint(t.clientX, t.clientY);
      if (!target) return;
      const groupEl = target.closest('.meld-group');
      if (groupEl) {
        groupEl.classList.add('drag-over');
      } else if (target.closest('#boardGroups')) {
        boardGroupsEl.classList.add('drag-over');
      } else if (
        target.closest('.hand-area') &&
        touchDrag.cardIds.every((id) => state.turnSnapshot.initialHandIds.has(id))
      ) {
        handAreaEl.classList.add('drag-over');
      }
    },
    { passive: false }
  );

  function finishTouchDrag(e) {
    if (!touchDrag) return;
    const wasActive = touchDrag.active;
    const cardIds = touchDrag.cardIds.slice();
    if (touchDrag.ghostEl) {
      touchDrag.ghostEl.remove();
    }
    clearDragOverHighlights();
    touchDrag = null;

    if (!wasActive || !e.changedTouches || e.changedTouches.length === 0) return;
    e.preventDefault();

    const t = e.changedTouches[0];
    const target = document.elementFromPoint(t.clientX, t.clientY);
    if (!target) return;

    const groupEl = target.closest('.meld-group');
    if (groupEl && groupEl.dataset.groupIndex !== undefined) {
      moveIdsToGroup(cardIds, Number(groupEl.dataset.groupIndex));
    } else if (target.closest('#boardGroups')) {
      moveIdsToNewGroup(cardIds);
    } else if (target.closest('.hand-area')) {
      if (cardIds.every((id) => state.turnSnapshot.initialHandIds.has(id))) {
        returnIdsToHand(cardIds);
      }
    }
  }

  document.addEventListener('touchend', finishTouchDrag, { passive: false });
  document.addEventListener('touchcancel', finishTouchDrag);

  // Lobby & Room state
  let lobbyMode = 'local';
  let currentRoomCode = '';
  let roomPlayers = [{ name: '1P', nickname: '' }];
  let isRoomHost = true;
  let pendingKickIndex = null;

  function getSavedNickname() {
    return (localStorage.getItem('rummicard_nickname') || '').slice(0, 5);
  }

  function saveNickname(val) {
    localStorage.setItem('rummicard_nickname', (val || '').trim().slice(0, 5));
  }

  function pushOnlineGameState(lastMessage, lastMessageType = 'info', winInfo = null) {
    if (!state.isOnline || !window.RummiOnline) return;
    window.RummiOnline.syncGameState(state.onlineRoomCode, {
      deck: state.deck,
      board: state.board,
      players: state.players,
      currentPlayerIndex: state.currentPlayerIndex,
      turnCount: state.turnCount,
      lastMessage,
      lastMessageType,
      winInfo,
    });
  }

  function handleOnlineRoomUpdate(roomData, clientId) {
    const players = Array.isArray(roomData.players) ? roomData.players : [];
    const amIInRoom = players.some((p) => p && p.id === clientId);
    if (!amIInRoom) {
      if (window.RummiOnline) window.RummiOnline.detachRoom();
      createRoomModal.classList.add('hidden');
      showLobbyScreen();
      joinRoomFeedbackEl.textContent = 'Kicked from room';
      joinRoomFeedbackEl.className = 'room-feedback error';
      return;
    }

    isRoomHost = roomData.hostId === clientId;
    roomPlayers = players.map((p) => ({ name: p.name, nickname: p.nickname || '' }));
    if (pendingKickIndex !== null && pendingKickIndex >= roomPlayers.length) {
      pendingKickIndex = null;
    }

    if (roomData.status === 'waiting') {
      renderRoomSlots();
      return;
    }

    if (roomData.status === 'playing' && roomData.game) {
      createRoomModal.classList.add('hidden');
      joinRoomModal.classList.add('hidden');
      lobbyScreenEl.classList.add('hidden');
      gameScreenEl.classList.remove('hidden');

      const g = roomData.game;
      const myIdx = players.findIndex((p) => p && p.id === clientId);
      state.isOnline = true;
      state.onlineRoomCode = currentRoomCode;
      state.myPlayerIndex = myIdx >= 0 ? myIdx : 0;
      state.playerCount = players.length;
      state.deck = Array.isArray(g.deck) ? g.deck : [];
      state.board = Array.isArray(g.board)
        ? g.board.map((grp) => (Array.isArray(grp) ? grp : []))
        : [];
      state.players = (Array.isArray(g.players) ? g.players : []).map((p) => ({
        ...p,
        hand: Array.isArray(p.hand) ? p.hand : [],
      }));
      state.currentPlayerIndex = g.currentPlayerIndex || 0;
      state.turnCount = g.turnCount || 1;
      state.selected = [];

      const myPlayer = state.players[state.myPlayerIndex];
      if (myPlayer) {
        sortCardsList(myPlayer.hand);
      }

      if (g.winInfo) {
        state.gameOver = true;
        winTitleEl.textContent = g.winInfo.title || `${g.winInfo.winnerName} 승리!`;
        updateWinModalReplayBtn();
        winModal.classList.remove('hidden');
      } else {
        state.gameOver = false;
        winModal.classList.add('hidden');
      }

      saveTurnSnapshot();
      if (g.lastMessage) {
        showBanner(g.lastMessage, g.lastMessageType || 'info');
        openInfoPopover();
      }
      render();
    }
  }

  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  function showLobbyScreen() {
    if (window.RummiOnline) window.RummiOnline.detachRoom();
    state.isOnline = false;
    gameScreenEl.classList.add('hidden');
    lobbyScreenEl.classList.remove('hidden');
    lobbyMainStepEl.classList.remove('hidden');
    lobbyCountStepEl.classList.add('hidden');
  }

  function showGameScreen(playerCount) {
    lobbyScreenEl.classList.add('hidden');
    gameScreenEl.classList.remove('hidden');
    startNewGame(playerCount);
  }

  function renderRoomSlots() {
    roomPlayerSlotsEl.innerHTML = '';
    roomPlayers.forEach((p, idx) => {
      const slot = document.createElement('div');
      slot.className = 'room-slot';
      if (isRoomHost && idx > 0 && pendingKickIndex === idx) {
        slot.classList.add('kick-armed');
      }
      slot.textContent = p.nickname ? `${p.name}[${p.nickname}]` : p.name;
      if (isRoomHost && idx > 0) {
        slot.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (pendingKickIndex === idx) {
            pendingKickIndex = null;
            if (window.RummiOnline && window.RummiOnline.isAvailable()) {
              await window.RummiOnline.kickPlayer(currentRoomCode, idx);
            } else {
              roomPlayers.splice(idx, 1);
              roomPlayers = roomPlayers.map((pl, i) => ({ ...pl, name: `${i + 1}P` }));
              renderRoomSlots();
            }
          } else {
            pendingKickIndex = idx;
            renderRoomSlots();
          }
        });
      }
      roomPlayerSlotsEl.appendChild(slot);
    });
    hostNicknameInput.classList.toggle('hidden', !isRoomHost);
    startOnlineGameBtn.disabled = !isRoomHost || roomPlayers.length < 2;
    startOnlineGameBtn.textContent = isRoomHost ? 'START GAME' : 'Waiting . . .';
    simJoinBtn.classList.toggle('hidden', !isRoomHost);
    simJoinBtn.disabled = roomPlayers.length >= 4;
  }

  async function openCreateRoomModal() {
    currentRoomCode = generateRoomCode();
    const savedNick = getSavedNickname();
    hostNicknameInput.value = savedNick;
    roomPlayers = [{ name: '1P', nickname: savedNick }];
    isRoomHost = true;
    pendingKickIndex = null;
    roomCodeDisplayEl.textContent = currentRoomCode;
    shareFeedbackEl.textContent = '';
    shareFeedbackEl.className = 'room-feedback';
    renderRoomSlots();
    createRoomModal.classList.remove('hidden');

    if (window.RummiOnline && window.RummiOnline.isAvailable()) {
      try {
        await window.RummiOnline.createRoom(currentRoomCode, savedNick, handleOnlineRoomUpdate);
      } catch (err) {
        shareFeedbackEl.textContent = err.message || '방 생성 오류';
        shareFeedbackEl.className = 'room-feedback error';
      }
    }
  }

  modeLocalBtn.addEventListener('click', () => {
    lobbyMode = 'local';
    modeLocalBtn.classList.add('active');
    modeOnlineBtn.classList.remove('active');
  });

  modeOnlineBtn.addEventListener('click', () => {
    lobbyMode = 'online';
    modeOnlineBtn.classList.add('active');
    modeLocalBtn.classList.remove('active');
  });

  lobbyPlayBtn.addEventListener('click', () => {
    if (lobbyMode === 'local') {
      lobbyMainStepEl.classList.add('hidden');
      lobbyCountStepEl.classList.remove('hidden');
    } else {
      openCreateRoomModal();
    }
  });

  lobbyBackBtn.addEventListener('click', () => {
    lobbyCountStepEl.classList.add('hidden');
    lobbyMainStepEl.classList.remove('hidden');
  });

  document.querySelectorAll('.lobby-count-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const count = Number(btn.dataset.startPlayers);
      showGameScreen(count);
    });
  });

  lobbyJoinBtn.addEventListener('click', () => {
    joinNicknameInput.value = getSavedNickname();
    joinRoomInput.value = '';
    joinRoomFeedbackEl.textContent = '';
    joinRoomFeedbackEl.className = 'room-feedback';
    joinRoomModal.classList.remove('hidden');
    joinNicknameInput.focus();
  });

  hostNicknameInput.addEventListener('input', () => {
    const nick = hostNicknameInput.value.trim().slice(0, 5);
    saveNickname(nick);
    if (roomPlayers[0]) roomPlayers[0].nickname = nick;
    renderRoomSlots();
    if (window.RummiOnline && window.RummiOnline.isAvailable() && currentRoomCode && isRoomHost) {
      window.RummiOnline.updateHostNickname(currentRoomCode, nick);
    }
  });

  closeCreateRoomBtn.addEventListener('click', () => createRoomModal.classList.add('hidden'));
  cancelJoinBtn.addEventListener('click', () => joinRoomModal.classList.add('hidden'));

  simJoinBtn.addEventListener('click', async () => {
    if (roomPlayers.length >= 4) return;
    if (window.RummiOnline && window.RummiOnline.isAvailable() && currentRoomCode) {
      await window.RummiOnline.addTestPlayer(currentRoomCode);
    } else {
      roomPlayers.push({ name: `${roomPlayers.length + 1}P`, nickname: '' });
      renderRoomSlots();
    }
  });

  copyCodeBtn.addEventListener('click', async () => {
    if (!currentRoomCode) return;
    try {
      await navigator.clipboard.writeText(currentRoomCode);
      shareFeedbackEl.textContent = '방 번호가 복사되었습니다!';
      shareFeedbackEl.className = 'room-feedback';
    } catch {
      shareFeedbackEl.textContent = `방 번호: ${currentRoomCode}`;
      shareFeedbackEl.className = 'room-feedback';
    }
  });

  shareRoomBtn.addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${currentRoomCode}`;
    const shareText = `RummiCard 방에 참여하세요! 방 번호: ${currentRoomCode}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'RummiCard', text: shareText, url: shareUrl });
        shareFeedbackEl.textContent = '공유 창을 열었습니다.';
        shareFeedbackEl.className = 'room-feedback';
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      shareFeedbackEl.textContent = '방 링크가 클립보드에 복사되었습니다!';
      shareFeedbackEl.className = 'room-feedback';
    } catch {
      shareFeedbackEl.textContent = shareUrl;
      shareFeedbackEl.className = 'room-feedback';
    }
  });

  startOnlineGameBtn.addEventListener('click', async () => {
    if (!isRoomHost || roomPlayers.length < 2) return;
    if (window.RummiOnline && window.RummiOnline.isAvailable()) {
      const playerCount = roomPlayers.length;
      const deck = R.shuffleDeck(R.createDeck());
      const startCards = playerCount === 4 ? 7 : 10;
      const players = [];
      for (let i = 0; i < playerCount; i++) {
        const hand = deck.splice(0, startCards);
        sortCardsList(hand);
        players.push({
          id: i + 1,
          name: `${i + 1}P`,
          nickname: (roomPlayers[i] && roomPlayers[i].nickname) || '',
          hand,
          registered: false,
        });
      }
      await window.RummiOnline.startOnlineGame(currentRoomCode, {
        deck,
        board: [],
        players,
        currentPlayerIndex: 0,
        turnCount: 1,
        lastMessage: `${playerCount}인 시작 (${startCards}장)`,
        lastMessageType: 'info',
        winInfo: null,
      });
    } else {
      createRoomModal.classList.add('hidden');
      showGameScreen(roomPlayers.length);
    }
  });

  joinRoomInput.addEventListener('input', () => {
    joinRoomInput.value = joinRoomInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });

  async function attemptJoinRoom(code) {
    if (!/^[A-Z0-9]{5}$/.test(code)) {
      joinRoomFeedbackEl.textContent = '5자리 숫자/영문 방 번호를 정확히 입력하세요.';
      joinRoomFeedbackEl.className = 'room-feedback error';
      return;
    }
    const nick = joinNicknameInput.value.trim().slice(0, 5);
    saveNickname(nick);
    currentRoomCode = code;
    if (window.RummiOnline && window.RummiOnline.isAvailable()) {
      joinRoomFeedbackEl.textContent = `Connecting [${code}]...`;
      joinRoomFeedbackEl.className = 'room-feedback';
      try {
        await window.RummiOnline.joinRoom(code, nick, handleOnlineRoomUpdate);
        joinRoomModal.classList.add('hidden');
        roomCodeDisplayEl.textContent = code;
        shareFeedbackEl.textContent = '';
        createRoomModal.classList.remove('hidden');
      } catch (err) {
        joinRoomFeedbackEl.textContent = err.message || 'Join failed';
        joinRoomFeedbackEl.className = 'room-feedback error';
      }
      return;
    }
    joinRoomFeedbackEl.textContent = `Connecting [${code}]...`;
    joinRoomFeedbackEl.className = 'room-feedback';
  }

  confirmJoinBtn.addEventListener('click', () => {
    const code = joinRoomInput.value.trim().toUpperCase();
    attemptJoinRoom(code);
  });

  goLobbyBtn.addEventListener('click', () => {
    menuPanel.classList.add('hidden');
    showLobbyScreen();
  });

  createRoomModal.addEventListener('click', () => {
    if (pendingKickIndex !== null) {
      pendingKickIndex = null;
      renderRoomSlots();
    }
  });

  function renderLobbyBackground() {
    if (!lobbyBgPatternEl) return;
    lobbyBgPatternEl.innerHTML = '';
    const pool = R.shuffleDeck(R.createDeck()).concat(R.shuffleDeck(R.createDeck()));
    let idx = 0;
    const rows = 16;
    const cols = 22;
    for (let r = 0; r < rows; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'lobby-bg-row';
      for (let c = 0; c < cols; c++) {
        const card = pool[idx % pool.length];
        idx++;
        rowEl.appendChild(createCardElement(card, { mini: false }));
      }
      lobbyBgPatternEl.appendChild(rowEl);
    }
  }

  renderLobbyBackground();

  // Start on Main Lobby screen (or auto-open shared room link)
  showLobbyScreen();
  const sharedRoomParam = new URLSearchParams(window.location.search).get('room');
  if (sharedRoomParam) {
    const cleanCode = sharedRoomParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (/^[A-Z0-9]{5}$/.test(cleanCode)) {
      lobbyMode = 'online';
      modeOnlineBtn.classList.add('active');
      modeLocalBtn.classList.remove('active');
      joinNicknameInput.value = getSavedNickname();
      joinRoomInput.value = cleanCode;
      joinRoomModal.classList.remove('hidden');
      attemptJoinRoom(cleanCode);
    }
  }
})();
