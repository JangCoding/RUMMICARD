(function () {
  'use strict';

  const R = window.TrumiRules;
  const I18N = window.TrumiI18n;
  const t = (key, params) => I18N.t(key, params);

  const state = {
    playerCount: 2,
    players: [],
    deck: [],
    board: [],
    currentPlayerIndex: 0,
    turnCount: 1,
    consecutivePasses: 0,
    turnSnapshot: null,
    turnHistory: [],
    selected: [], // [{ source: 'hand'|'board', groupIndex?: number, cardId: string }]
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
  const lobbyQuickJoinBtn = document.getElementById('lobbyQuickJoinBtn');
  const lobbyJoinBtn = document.getElementById('lobbyJoinBtn');
  const lobbyRulesBtn = document.getElementById('lobbyRulesBtn');
  const lobbyFeedbackEl = document.getElementById('lobbyFeedback');
  const lobbyBackBtn = document.getElementById('lobbyBackBtn');
  const likeBtn = document.getElementById('likeBtn');
  const likeCountEl = document.getElementById('likeCount');
  const goLobbyBtn = document.getElementById('goLobbyBtn');

  const createRoomModal = document.getElementById('createRoomModal');
  const closeCreateRoomBtn = document.getElementById('closeCreateRoomBtn');
  const roomVisSwitchEl = document.getElementById('roomVisSwitch');
  const roomPublicBtn = document.getElementById('roomPublicBtn');
  const roomPrivateBtn = document.getElementById('roomPrivateBtn');
  const roomCodeDisplayEl = document.getElementById('roomCodeDisplay');
  const copyCodeBtn = document.getElementById('copyCodeBtn');
  const hostNicknameInput = document.getElementById('hostNicknameInput');
  const shareRoomBtn = document.getElementById('shareRoomBtn');
  const shareFeedbackEl = document.getElementById('shareFeedback');
  const roomPlayerSlotsEl = document.getElementById('roomPlayerSlots');
  const roomWaitingHintEl = document.getElementById('roomWaitingHint');
  const startOnlineGameBtn = document.getElementById('startOnlineGameBtn');

  const joinRoomModal = document.getElementById('joinRoomModal');
  const closeJoinRoomBtn = document.getElementById('closeJoinRoomBtn');
  const joinNicknameInput = document.getElementById('joinNicknameInput');
  const cancelJoinBtn = document.getElementById('cancelJoinBtn');
  const joinRoomInput = document.getElementById('joinRoomInput');
  const joinRoomFeedbackEl = document.getElementById('joinRoomFeedback');
  const confirmJoinBtn = document.getElementById('confirmJoinBtn');

  const hostLeftModal = document.getElementById('hostLeftModal');
  const hostLeftExitBtn = document.getElementById('hostLeftExitBtn');

  const playersBarEl = document.getElementById('playersBar');
  const deckCountLabelEl = document.getElementById('deckCountLabel');
  const turnTimerLabelEl = document.getElementById('turnTimerLabel');
  const toastBannerEl = document.getElementById('toastBanner');
  const boardGroupsEl = document.getElementById('boardGroups');
  const turnWaitBadgeEl = document.getElementById('turnWaitBadge');
  const playGroupBtn = document.getElementById('playGroupBtn');
  const returnToHandBtn = document.getElementById('returnToHandBtn');
  const resetTurnBtn = document.getElementById('resetTurnBtn');
  const endTurnBtn = document.getElementById('endTurnBtn');
  const handAreaEl = document.querySelector('.hand-area');
  const handOwnerTitleEl = document.getElementById('handOwnerTitle');
  const handRegBadgeEl = document.getElementById('handRegBadge');
  const playerHandEl = document.getElementById('playerHand');
  const menuToggleBtn = document.getElementById('menuToggleBtn');
  const menuPanel = document.getElementById('menuPanel');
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

  // Helpers
  const cloneCards = (cards) => cards.map((c) => ({ ...c }));
  const cloneBoard = (board) => board.map((g) => cloneCards(g));

  const TURN_LIMIT_SEC = 60;
  let turnSecondsLeft = TURN_LIMIT_SEC;
  let turnTimerInterval = null;
  let toastTimer = null;
  let reasonTimer = null;

  function updateTurnTimerUI() {
    if (!turnTimerLabelEl) return;
    turnTimerLabelEl.textContent = `⏳ ${turnSecondsLeft}`;
    turnTimerLabelEl.classList.toggle('urgent', turnSecondsLeft <= 10 && !state.gameOver);
  }

  function stopTurnTimer() {
    if (turnTimerInterval) {
      clearInterval(turnTimerInterval);
      turnTimerInterval = null;
    }
  }

  function startTurnTimer(seconds = TURN_LIMIT_SEC) {
    stopTurnTimer();
    turnSecondsLeft = Math.max(0, seconds);
    updateTurnTimerUI();
    if (state.gameOver) return;
    turnTimerInterval = setInterval(() => {
      if (state.gameOver || gameScreenEl.classList.contains('hidden')) {
        stopTurnTimer();
        return;
      }
      turnSecondsLeft = Math.max(0, turnSecondsLeft - 1);
      updateTurnTimerUI();
      if (turnSecondsLeft === 0) {
        stopTurnTimer();
        if (isMyTurn()) {
          handleDrawAndPass('timeoutLog');
        }
      }
    }, 1000);
  }

  function showToast(msg, type = 'info') {
    if (!msg) return;
    toastBannerEl.textContent = msg;
    toastBannerEl.className = `toast-banner ${type}`;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastBannerEl.classList.add('hidden');
      toastTimer = null;
    }, 3000);
  }

  function hideToast() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    toastBannerEl.classList.add('hidden');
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
      if (top < 8) top = rect.bottom + 8;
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

  function dealPlayers(playerSpecs) {
    const deck = R.shuffleDeck(R.createDeck());
    const startCards = playerSpecs.length === 4 ? 7 : 10;
    const players = playerSpecs.map((spec, i) => {
      const hand = deck.splice(0, startCards);
      sortCardsList(hand);
      return {
        id: i + 1,
        name: `${i + 1}P`,
        nickname: (spec && spec.nickname) || '',
        hand,
        registered: false,
      };
    });
    return { deck, players, startCards };
  }

  function startNewGame(playerCount) {
    state.isOnline = false;
    state.onlineRoomCode = '';
    state.myPlayerIndex = 0;
    state.playerCount = playerCount;

    const specs = Array.from({ length: playerCount }, () => ({ nickname: '' }));
    const { deck, players, startCards } = dealPlayers(specs);

    state.players = players;
    state.deck = deck;
    state.board = [];
    state.currentPlayerIndex = 0;
    state.turnCount = 1;
    state.consecutivePasses = 0;
    state.selected = [];
    state.gameOver = false;

    winModal.classList.add('hidden');
    hostLeftModal.classList.add('hidden');
    saveTurnSnapshot();
    render();
    startTurnTimer();
    showToast(t('gameStartLog', { n: playerCount, cards: startCards }), 'info');
  }

  function getCurrentPlayer() {
    return state.players[state.currentPlayerIndex];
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
    };
  }

  function pushTurnHistory() {
    const player = getCurrentPlayer();
    state.turnHistory.push({
      board: cloneBoard(state.board),
      hand: cloneCards(player.hand),
    });
  }

  function isSelected(source, cardId) {
    return state.selected.some((s) => s.source === source && s.cardId === cardId);
  }

  function isFromTurnHand(cardId) {
    return Boolean(state.turnSnapshot && state.turnSnapshot.initialHandIds.has(cardId));
  }

  // Zero-rebuild card selection toggle
  function toggleSelect(source, cardId, groupIndex = null) {
    if (state.gameOver || !isMyTurn()) return;
    const player = getCurrentPlayer();

    if (source === 'board' && !player.registered && !isFromTurnHand(cardId)) {
      showToast(t('errBoardLocked'), 'error');
      return;
    }

    const idx = state.selected.findIndex((s) => s.cardId === cardId);
    const nowSelected = idx === -1;
    if (nowSelected) {
      state.selected.push({ source, groupIndex, cardId });
    } else {
      state.selected.splice(idx, 1);
    }

    const cardEl = document.querySelector(`.card[data-card-id="${cardId}"]`);
    if (cardEl) {
      cardEl.classList.toggle('selected', nowSelected);
    }
    const hasSel = state.selected.length > 0;
    boardGroupsEl.querySelectorAll('.meld-group').forEach((g) => {
      g.classList.toggle('tap-target', hasSel);
    });
    renderActionBar();
  }

  function extractCardsByIds(cardIds, targetGroup = null) {
    const player = getCurrentPlayer();
    const extracted = [];
    const idSet = new Set(cardIds);

    const remainingHand = [];
    for (const c of player.hand) {
      if (idSet.has(c.id)) extracted.push(c);
      else remainingHand.push(c);
    }
    player.hand = remainingHand;

    const newBoard = [];
    let updatedTargetGroup = null;
    for (const group of state.board) {
      const rem = [];
      for (const c of group) {
        if (idSet.has(c.id)) extracted.push(c);
        else rem.push(c);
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
    return { extracted, updatedTargetGroup };
  }

  function moveIdsToNewGroup(cardIds) {
    if (!cardIds || cardIds.length === 0 || state.gameOver || !isMyTurn()) return;
    pushTurnHistory();
    const { extracted } = extractCardsByIds(cardIds);
    if (extracted.length === 0) {
      state.turnHistory.pop();
      return;
    }
    sortGroupCards(extracted);
    state.board.push(extracted);
    render();
  }

  function moveIdsToGroup(cardIds, targetGroupIndex) {
    if (!cardIds || cardIds.length === 0 || state.gameOver || !isMyTurn()) return;
    const player = getCurrentPlayer();
    const targetGroup = state.board[targetGroupIndex];
    if (!targetGroup) return;

    if (!player.registered) {
      const hasInitialBoardCard = targetGroup.some((c) => !isFromTurnHand(c.id));
      if (hasInitialBoardCard) {
        showToast(t('errBeforeRegBoard'), 'error');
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
    render();
  }

  function returnIdsToHand(cardIds) {
    if (!cardIds || cardIds.length === 0 || state.gameOver || !isMyTurn()) return;
    if (!cardIds.every(isFromTurnHand)) {
      showToast(t('errNoBoardTake'), 'error');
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
    render();
  }

  function handlePlayGroup() {
    moveIdsToNewGroup(state.selected.map((s) => s.cardId));
  }

  function handleUndo() {
    if (state.gameOver || state.turnHistory.length === 0 || !isMyTurn()) return;
    const prev = state.turnHistory.pop();
    const player = getCurrentPlayer();
    state.board = prev.board;
    player.hand = prev.hand;
    state.selected = [];
    render();
  }

  function handleResetTurn() {
    if (state.gameOver || !isMyTurn()) return;
    const player = getCurrentPlayer();
    state.board = cloneBoard(state.turnSnapshot.board);
    player.hand = cloneCards(state.turnSnapshot.hand);
    state.turnHistory = [];
    state.selected = [];
    render();
    showToast(t('resetLog', { name: formatPlayerLabel(player) }), 'info');
  }

  function formatPlayerLabel(player) {
    if (!player) return '';
    return player.nickname ? `${player.name}[${player.nickname}]` : player.name;
  }

  function formatGroupShort(group) {
    const ev = R.evaluateMeld(group);
    if (!ev.valid) return '?';
    if (ev.isRoyalStraightFlush) return t('meld_royal');

    const nonJoker = group.find((c) => !c.isJoker);
    const rankStr = nonJoker ? R.rankLabel(nonJoker.rank) : 'JK';
    const typeName = t(`meld_${ev.type}`);
    if (ev.type === 'two_card' || ev.type === 'three_card' || ev.type === 'four_card') {
      return `${rankStr} ${typeName}`;
    }
    return typeName;
  }

  function resolveStalemateWinner() {
    let bestPlayer = state.players[0];
    let bestScore = Infinity;
    let bestCount = Infinity;
    for (const p of state.players) {
      const score = R.calculateHandScore(p.hand);
      if (score < bestScore || (score === bestScore && p.hand.length < bestCount)) {
        bestScore = score;
        bestCount = p.hand.length;
        bestPlayer = p;
      }
    }
    return { winner: bestPlayer, score: bestScore };
  }

  function handleDrawAndPass(logKey = 'passLog') {
    if (state.gameOver || !isMyTurn()) return;
    const player = getCurrentPlayer();
    state.board = cloneBoard(state.turnSnapshot.board);
    player.hand = cloneCards(state.turnSnapshot.hand);
    state.selected = [];

    if (state.deck.length > 0) {
      const drawn = state.deck.shift();
      player.hand.push(drawn);
      sortCardsList(player.hand);
      state.consecutivePasses = 0;
    } else {
      state.consecutivePasses += 1;
      if (state.consecutivePasses >= state.players.length) {
        state.gameOver = true;
        stopTurnTimer();
        render();
        const { winner, score } = resolveStalemateWinner();
        const wLabel = formatPlayerLabel(winner);
        const winParams = { name: wLabel, pts: score, turns: state.turnCount };
        winTitleEl.textContent = t('winStalemate', winParams);
        updateWinModalReplayBtn();
        winModal.classList.remove('hidden');
        if (state.isOnline) {
          pushOnlineGameState('winStalemate', winParams, 'success', {
            winnerName: wLabel,
            winType: 'stalemate',
            turnCount: state.turnCount,
            winKey: 'winStalemate',
            winParams,
          });
        }
        return;
      }
    }

    const pLabel = formatPlayerLabel(player);
    const msgParams = { name: pLabel };
    const toastType = logKey === 'timeoutLog' ? 'error' : 'info';
    advanceTurn(logKey, msgParams, toastType);
    if (state.isOnline) {
      pushOnlineGameState(logKey, msgParams, toastType, null);
    }
  }

  function translateRuleError(res) {
    if (!res.errorKey) return res.error || '';
    if (res.errorKey === 'errInvalidGroup' && res.errorParams) {
      const inner = res.errorParams.reasonKey ? t(res.errorParams.reasonKey) : res.errorParams.reason;
      return t('errInvalidGroup', { idx: res.errorParams.idx, reason: inner });
    }
    return t(res.errorKey, res.errorParams);
  }

  function handleEndTurn() {
    if (state.gameOver || !isMyTurn()) return;
    const player = getCurrentPlayer();
    const playedCount = state.turnSnapshot.initialHandIds.size - player.hand.length;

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
      showToast(translateRuleError(result), 'error');
      return;
    }

    const wasRegistered = player.registered;
    player.registered = true;
    state.consecutivePasses = 0;
    state.board = state.board.filter((g) => g.length > 0);
    state.selected = [];

    const pLabel = formatPlayerLabel(player);
    if (result.winType) {
      state.gameOver = true;
      stopTurnTimer();
      render();
      const winKey = result.winType === 'royal_straight_flush' ? 'winRoyal' : 'winNormal';
      const winParams = { name: pLabel, turns: state.turnCount };
      winTitleEl.textContent = t(winKey, winParams);
      updateWinModalReplayBtn();
      winModal.classList.remove('hidden');
      if (state.isOnline) {
        pushOnlineGameState(winKey, winParams, 'success', {
          winnerName: pLabel,
          winType: result.winType,
          turnCount: state.turnCount,
          winKey,
          winParams,
        });
      }
      return;
    }

    const touchedGroups = state.board.filter((g) => g.some((c) => isFromTurnHand(c.id)));
    const summary = touchedGroups.map(formatGroupShort).join(' / ');
    const msgKey = wasRegistered ? 'playLog' : 'regLog';
    const msgParams = { name: pLabel, summary };
    advanceTurn(msgKey, msgParams, 'success');
    if (state.isOnline) {
      pushOnlineGameState(msgKey, msgParams, 'success', null);
    }
  }

  function advanceTurn(msgKey, msgParams, toastType = 'success') {
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    state.turnCount += 1;
    saveTurnSnapshot();
    render();
    startTurnTimer();
    showToast(t(msgKey, msgParams), toastType);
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
      return primary === 'rank' ? (rDiff !== 0 ? rDiff : sDiff) : sDiff !== 0 ? sDiff : rDiff;
    });
  }

  function sortGroupCards(group) {
    if (!group || group.length <= 1) return;
    const evalRes = R.evaluateMeld(group);
    if (evalRes.valid && Array.isArray(evalRes.orderedIds)) {
      const byId = new Map(group.map((c) => [c.id, c]));
      const ordered = evalRes.orderedIds.map((id) => byId.get(id)).filter(Boolean);
      if (ordered.length === group.length) {
        group.splice(0, group.length, ...ordered);
        return;
      }
    }
    sortCardsList(group, 'rank', 'asc', 'asc');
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
    const viewer = getViewingPlayer();
    if (viewer) sortCardsList(viewer.hand);
    renderSortButtons();
    renderHand();
  }

  function createCardElement(card, { source = null, groupIndex = null } = {}) {
    const el = document.createElement('div');
    const suitClass = card.isJoker ? 'suit-JOKER' : `suit-${card.suit}`;
    el.className = `card ${suitClass}`;

    if (source) {
      el.dataset.cardId = card.id;
      el.dataset.source = source;
      if (groupIndex !== null) el.dataset.groupIndex = String(groupIndex);
      if (isSelected(source, card.id)) el.classList.add('selected');
      if (source === 'board' && isFromTurnHand(card.id)) el.classList.add('from-hand-this-turn');
      if (!state.gameOver && isMyTurn()) el.draggable = true;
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
    return el;
  }

  function getFirstRegContext() {
    const player = getCurrentPlayer();
    if (!player || player.registered) return { totalNewScore: 0, allNewValid: true, isLowFirstReg: false };
    let totalNewScore = 0;
    let hasNewGroup = false;
    let allNewValid = true;
    for (const g of state.board) {
      if (g.some((c) => isFromTurnHand(c.id))) {
        hasNewGroup = true;
        const ev = R.evaluateMeld(g);
        if (!ev.valid || !ev.canFirstRegister) {
          allNewValid = false;
        } else {
          totalNewScore += ev.score;
        }
      }
    }
    return {
      totalNewScore,
      hasNewGroup,
      allNewValid,
      isLowFirstReg: hasNewGroup && allNewValid && totalNewScore < 12,
    };
  }

  function getGroupBoardStatus(group, player, firstRegCtx) {
    const evalRes = R.evaluateMeld(group);
    if (!evalRes.valid) {
      const reason = evalRes.reasonKey ? t(evalRes.reasonKey, evalRes.reasonParams) : evalRes.reason;
      return { isRed: true, evalRes, reason };
    }
    const playedThisTurn = group.some((c) => isFromTurnHand(c.id));
    if (!player.registered && playedThisTurn) {
      if (!evalRes.canFirstRegister) {
        return { isRed: true, evalRes, reason: t('errFirstRegTwoCard') };
      }
      if (firstRegCtx && firstRegCtx.isLowFirstReg) {
        return {
          isRed: true,
          evalRes,
          reason: t('errFirstRegPoints', { pts: firstRegCtx.totalNewScore }),
        };
      }
    }
    return { isRed: false, evalRes, reason: null };
  }

  function renderPlayersBar() {
    playersBarEl.innerHTML = '';
    state.players.forEach((p, idx) => {
      const pill = document.createElement('div');
      const regClass = p.registered ? 'registered' : 'unregistered';
      const activeClass = idx === state.currentPlayerIndex ? 'active' : '';
      pill.className = `player-pill ${regClass} ${activeClass}`.trim();

      const dot = document.createElement('span');
      dot.className = 'player-dot';

      const nameEl = document.createElement('strong');
      const isFourPlayers = state.players.length >= 4;
      const isActive = idx === state.currentPlayerIndex;
      const showNick = p.nickname && (!isFourPlayers || isActive);
      nameEl.textContent = showNick ? p.nickname : p.name;

      const countEl = document.createElement('span');
      countEl.textContent = String(p.hand.length);

      pill.appendChild(dot);
      pill.appendChild(nameEl);
      pill.appendChild(countEl);
      playersBarEl.appendChild(pill);
    });

    deckCountLabelEl.textContent = t('deckCount', { n: state.deck.length });
  }

  function renderBoard() {
    const prevScroll = boardGroupsEl.scrollTop;
    boardGroupsEl.innerHTML = '';
    if (state.board.length === 0) return;

    const player = getCurrentPlayer();
    const firstRegCtx = getFirstRegContext();
    const hasSel = state.selected.length > 0;

    state.board.forEach((group, gIdx) => {
      const { isRed, evalRes, reason } = getGroupBoardStatus(group, player, firstRegCtx);
      const groupEl = document.createElement('div');
      groupEl.className = 'meld-group';
      groupEl.dataset.groupIndex = String(gIdx);
      if (isRed) groupEl.classList.add('invalid');
      if (evalRes.isRoyalStraightFlush) groupEl.classList.add('royal');
      if (hasSel) groupEl.classList.add('tap-target');

      const playedThisTurn = group.some((c) => isFromTurnHand(c.id));
      const showHeader = !evalRes.valid ? false : !player.registered && playedThisTurn;

      if (!evalRes.valid) {
        const badge = document.createElement('span');
        badge.className = 'badge badge-bad badge-corner-alert';
        badge.textContent = '!';
        badge.dataset.reason = reason || '';
        groupEl.appendChild(badge);
      } else if (showHeader || evalRes.isRoyalStraightFlush) {
        const header = document.createElement('div');
        header.className = 'meld-group-header';
        const badge = document.createElement('span');
        const meldName = evalRes.isRoyalStraightFlush ? t('meld_royal') : t(`meld_${evalRes.type}`);
        if (evalRes.isRoyalStraightFlush) {
          badge.className = 'badge badge-royal';
          badge.textContent = meldName;
        } else if (isRed) {
          badge.className = 'badge badge-bad';
          badge.textContent = `${meldName} · ${evalRes.score}`;
          badge.dataset.reason = reason || '';
        } else {
          badge.className = 'badge badge-ok';
          badge.textContent = `${meldName} · ${evalRes.score}`;
        }
        header.appendChild(badge);
        groupEl.appendChild(header);
      }

      const cardsWrap = document.createElement('div');
      cardsWrap.className = 'meld-cards';
      group.forEach((c) => {
        cardsWrap.appendChild(createCardElement(c, { source: 'board', groupIndex: gIdx }));
      });

      groupEl.appendChild(cardsWrap);
      boardGroupsEl.appendChild(groupEl);
    });

    boardGroupsEl.scrollTop = prevScroll;
  }

  function renderActionBar() {
    const count = state.selected.length;
    const myTurn = isMyTurn();
    playGroupBtn.disabled = count === 0 || state.gameOver || !myTurn;
    returnToHandBtn.disabled = state.turnHistory.length === 0 || state.gameOver || !myTurn;

    const player = getCurrentPlayer();
    const firstRegCtx = getFirstRegContext();
    const hasRedGroup = state.board.some((g) => getGroupBoardStatus(g, player, firstRegCtx).isRed);
    const playedCount =
      state.turnSnapshot && player ? state.turnSnapshot.initialHandIds.size - player.hand.length : 0;

    endTurnBtn.textContent = playedCount > 0 ? t('actionDone') : t('actionPass');
    endTurnBtn.className = 'btn btn-success';
    endTurnBtn.disabled = state.gameOver || hasRedGroup || !myTurn;
    resetTurnBtn.disabled = state.gameOver || !myTurn;
  }

  function renderSortButtons() {
    const rankArrow = state.handSortRankDir === 'desc' ? '▼' : '▲';
    const suitArrow = state.handSortSuitDir === 'desc' ? '▼' : '▲';
    sortRankBtn.textContent = `# ${rankArrow}`;
    sortSuitBtn.textContent = `♠ ${suitArrow}`;

    sortRankBtn.className =
      state.handSortPrimary === 'rank' ? 'btn btn-sm btn-sort-active' : 'btn btn-sm btn-outline';
    sortSuitBtn.className =
      state.handSortPrimary === 'suit' ? 'btn btn-sm btn-sort-active' : 'btn btn-sm btn-outline';
  }

  function renderHand() {
    const player = getViewingPlayer();
    if (!player) return;
    const label = formatPlayerLabel(player);
    handOwnerTitleEl.textContent =
      state.isOnline && !isMyTurn() ? `${label} ${t('waitingSuffix')}` : label;

    if (player.registered) {
      handRegBadgeEl.className = 'badge hidden';
      handRegBadgeEl.textContent = '';
    } else {
      const ctx = getFirstRegContext();
      handRegBadgeEl.className = 'badge badge-wait';
      handRegBadgeEl.textContent =
        ctx.hasNewGroup && isMyTurn()
          ? t('unregisteredPts', { pts: ctx.totalNewScore })
          : t('unregistered');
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
      turnWaitBadgeEl.textContent = t('playingTurn', { name: formatPlayerLabel(active) });
      turnWaitBadgeEl.classList.remove('hidden');
    } else {
      turnWaitBadgeEl.classList.add('hidden');
    }
  }

  // Delegated click handlers for Board & Hand (Tap-to-add & Select)
  boardGroupsEl.addEventListener('click', (e) => {
    if (state.gameOver || !isMyTurn()) return;
    const alertBadge = e.target.closest('.badge-bad');
    if (alertBadge && alertBadge.dataset.reason) {
      e.stopPropagation();
      showReasonPopup(alertBadge.dataset.reason, alertBadge.closest('.meld-group') || alertBadge);
      return;
    }

    const groupEl = e.target.closest('.meld-group');
    if (state.selected.length > 0) {
      if (groupEl && groupEl.dataset.groupIndex !== undefined) {
        moveIdsToGroup(
          state.selected.map((s) => s.cardId),
          Number(groupEl.dataset.groupIndex)
        );
      } else {
        moveIdsToNewGroup(state.selected.map((s) => s.cardId));
      }
      return;
    }

    const cardEl = e.target.closest('.card[data-card-id]');
    if (cardEl) {
      toggleSelect('board', cardEl.dataset.cardId, Number(cardEl.dataset.groupIndex));
      return;
    }

    if (groupEl && groupEl.classList.contains('invalid')) {
      const badge = groupEl.querySelector('.badge-bad');
      if (badge && badge.dataset.reason) {
        e.stopPropagation();
        showReasonPopup(badge.dataset.reason, groupEl);
      }
    }
  });

  playerHandEl.addEventListener('click', (e) => {
    const cardEl = e.target.closest('.card[data-card-id]');
    if (!cardEl) return;
    toggleSelect('hand', cardEl.dataset.cardId);
  });

  // Initialize Drag & Drop module
  if (window.RummiDnd) {
    window.RummiDnd.init({
      boardGroupsEl,
      playerHandEl,
      handAreaEl,
      canInteract: () => !state.gameOver && isMyTurn(),
      canMoveBoardCard: (cardId) => {
        const p = getCurrentPlayer();
        return (p && p.registered) || isFromTurnHand(cardId);
      },
      isFromTurnHand,
      getSelectedIds: () => state.selected.map((s) => s.cardId),
      isSelected,
      onMoveToNewGroup: moveIdsToNewGroup,
      onMoveToGroup: moveIdsToGroup,
      onReturnToHand: returnIdsToHand,
      onBlockedBoardDrag: () => showToast(t('errBoardLocked'), 'error'),
    });
  }

  // Menu, Modals & Preferences
  function renderDosButton() {
    if (!dosModeBtn) return;
    const isDos = document.body.classList.contains('dos-mode');
    dosModeBtn.textContent = isDos ? `${t('dosMode')} ✓` : t('dosMode');
    dosModeBtn.className = isDos ? 'btn btn-sm btn-sort-active' : 'btn btn-sm btn-outline';
    dosModeBtn.setAttribute('aria-pressed', String(isDos));
  }

  function applySavedPrefs() {
    try {
      if (localStorage.getItem('rummicard_dos') === '1') {
        document.body.classList.add('dos-mode');
      }
      if (localStorage.getItem('rummicard_compact') === '1') {
        document.body.classList.add('compact-cards');
        compactBtn.className = 'btn btn-sm btn-sort-active compact-btn';
      }
    } catch {}
    renderDosButton();
  }

  menuToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = menuPanel.classList.toggle('hidden');
    menuToggleBtn.setAttribute('aria-expanded', String(!isHidden));
  });

  toastBannerEl.addEventListener('click', hideToast);

  document.addEventListener('click', (e) => {
    if (!menuPanel.classList.contains('hidden') && !menuPanel.contains(e.target) && e.target !== menuToggleBtn) {
      menuPanel.classList.add('hidden');
      menuToggleBtn.setAttribute('aria-expanded', 'false');
    }
    if (!meldReasonPopupEl.classList.contains('hidden')) {
      hideReasonPopup();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      rulesModal.classList.add('hidden');
      joinRoomModal.classList.add('hidden');
      menuPanel.classList.add('hidden');
      hideReasonPopup();
    }
  });

  dosModeBtn.addEventListener('click', () => {
    const on = document.body.classList.toggle('dos-mode');
    try {
      localStorage.setItem('rummicard_dos', on ? '1' : '0');
    } catch {}
    renderDosButton();
    menuPanel.classList.add('hidden');
  });

  compactBtn.addEventListener('click', () => {
    const isCompact = document.body.classList.toggle('compact-cards');
    compactBtn.className = isCompact
      ? 'btn btn-sm btn-sort-active compact-btn'
      : 'btn btn-sm btn-outline compact-btn';
    try {
      localStorage.setItem('rummicard_compact', isCompact ? '1' : '0');
    } catch {}
  });

  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      I18N.setLang(btn.dataset.langBtn);
      renderDosButton();
      if (!gameScreenEl.classList.contains('hidden')) {
        render();
      } else {
        renderRoomSlots();
      }
    });
  });

  playGroupBtn.addEventListener('click', handlePlayGroup);
  returnToHandBtn.addEventListener('click', handleUndo);
  resetTurnBtn.addEventListener('click', handleResetTurn);
  endTurnBtn.addEventListener('click', handleEndTurn);

  sortRankBtn.addEventListener('click', () => sortHand('rank'));
  sortSuitBtn.addEventListener('click', () => sortHand('suit'));

  rulesBtn.addEventListener('click', () => {
    menuPanel.classList.add('hidden');
    rulesModal.classList.remove('hidden');
  });
  if (lobbyRulesBtn) {
    lobbyRulesBtn.addEventListener('click', () => {
      rulesModal.classList.remove('hidden');
    });
  }
  closeRulesBtn.addEventListener('click', () => rulesModal.classList.add('hidden'));
  rulesModal.addEventListener('click', (e) => {
    if (e.target === rulesModal) rulesModal.classList.add('hidden');
  });

  function updateWinModalReplayBtn() {
    if (state.isOnline && !isRoomHost) {
      playAgainBtn.disabled = true;
      playAgainBtn.textContent = t('waitingHost');
    } else {
      playAgainBtn.disabled = false;
      playAgainBtn.textContent = t('replay');
    }
  }

  let replayBusy = false;
  playAgainBtn.addEventListener('click', async () => {
    if (replayBusy) return;
    if (state.isOnline) {
      if (!isRoomHost || !window.RummiOnline) return;
      replayBusy = true;
      try {
        const { deck, players, startCards } = dealPlayers(state.players);
        await window.RummiOnline.startOnlineGame(state.onlineRoomCode, {
          deck,
          board: [],
          players,
          currentPlayerIndex: 0,
          turnCount: 1,
          lastMessageKey: 'restartLog',
          lastMessageParams: { n: players.length, cards: startCards },
          lastMessageType: 'info',
          winInfo: null,
        });
      } catch (err) {
        showToast(err.message || 'Replay error', 'error');
      } finally {
        replayBusy = false;
      }
    } else {
      startNewGame(state.playerCount);
    }
  });

  // Lobby & Online Room Controller
  let lobbyMode = 'local';
  let currentRoomCode = '';
  let roomPlayers = [{ name: '1P', nickname: '' }];
  let isRoomHost = true;
  let isRoomPublic = true;
  let pendingKickIndex = null;
  let lastSyncedTurnSig = '';
  let hostGraceTimer = null;

  function clearHostGraceTimer() {
    if (hostGraceTimer) {
      clearTimeout(hostGraceTimer);
      hostGraceTimer = null;
    }
  }

  function getSavedNickname() {
    try {
      return (localStorage.getItem('rummicard_nickname') || '').slice(0, 5);
    } catch {
      return '';
    }
  }

  function saveNickname(val) {
    try {
      localStorage.setItem('rummicard_nickname', (val || '').trim().slice(0, 5));
    } catch {}
  }

  function pushOnlineGameState(lastMessageKey, lastMessageParams, lastMessageType = 'info', winInfo = null) {
    if (!state.isOnline || !window.RummiOnline) return;
    lastSyncedTurnSig = `${state.turnCount}:${state.currentPlayerIndex}`;
    window.RummiOnline
      .syncGameState(state.onlineRoomCode, {
        deck: state.deck,
        board: state.board,
        players: state.players,
        currentPlayerIndex: state.currentPlayerIndex,
        turnCount: state.turnCount,
        consecutivePasses: state.consecutivePasses,
        lastMessageKey,
        lastMessageParams,
        lastMessageType,
        winInfo,
      })
      .catch((err) => showToast(err.message || 'Sync error', 'error'));
  }

  function handleOnlineRoomUpdate(roomData, clientId) {
    if (roomData.hostLeft || roomData.status === 'closed') {
      clearHostGraceTimer();
      if (window.RummiOnline) window.RummiOnline.detachRoom();
      if (!isRoomHost) {
        createRoomModal.classList.add('hidden');
        winModal.classList.add('hidden');
        hostLeftModal.classList.remove('hidden');
      }
      return;
    }

    isRoomHost = roomData.hostId === clientId;

    // 60-second grace period if host temporarily backgrounds (e.g., KakaoTalk)
    if (roomData.hostDisconnectedAt && !isRoomHost) {
      const graceMs = (window.RummiOnline && window.RummiOnline.HOST_GRACE_MS) || 60000;
      const elapsed = Math.max(0, Date.now() - roomData.hostDisconnectedAt);
      const remaining = Math.max(0, graceMs - elapsed);
      clearHostGraceTimer();
      hostGraceTimer = setTimeout(() => {
        if (window.RummiOnline) window.RummiOnline.detachRoom();
        createRoomModal.classList.add('hidden');
        winModal.classList.add('hidden');
        hostLeftModal.classList.remove('hidden');
      }, remaining);
    } else {
      clearHostGraceTimer();
    }

    const players = Array.isArray(roomData.players) ? roomData.players : [];
    const amIInRoom = players.some((p) => p && p.id === clientId);
    if (!amIInRoom) {
      if (window.RummiOnline) window.RummiOnline.detachRoom();
      createRoomModal.classList.add('hidden');
      showLobbyScreen();
      joinRoomFeedbackEl.textContent = t('kicked');
      joinRoomFeedbackEl.className = 'room-feedback error';
      return;
    }

    isRoomHost = roomData.hostId === clientId;
    if (typeof roomData.isPublic === 'boolean') {
      isRoomPublic = roomData.isPublic;
    }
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
      state.consecutivePasses = g.consecutivePasses || 0;
      state.selected = [];

      const myPlayer = state.players[state.myPlayerIndex];
      if (myPlayer) sortCardsList(myPlayer.hand);

      if (g.winInfo) {
        state.gameOver = true;
        stopTurnTimer();
        winTitleEl.textContent = g.winInfo.winKey
          ? t(g.winInfo.winKey, g.winInfo.winParams)
          : g.winInfo.title || '';
        updateWinModalReplayBtn();
        winModal.classList.remove('hidden');
      } else {
        state.gameOver = false;
        winModal.classList.add('hidden');
      }

      saveTurnSnapshot();
      render();

      const sig = `${state.turnCount}:${state.currentPlayerIndex}`;
      if (sig !== lastSyncedTurnSig) {
        lastSyncedTurnSig = sig;
        if (!state.gameOver) startTurnTimer();
        if (g.lastMessageKey) {
          showToast(t(g.lastMessageKey, g.lastMessageParams), g.lastMessageType || 'info');
        }
      }
    }
  }

  function showLobbyScreen() {
    stopTurnTimer();
    clearHostGraceTimer();
    if (window.RummiOnline) window.RummiOnline.detachRoom();
    state.isOnline = false;
    state.onlineRoomCode = '';
    lastSyncedTurnSig = '';
    hostLeftModal.classList.add('hidden');
    gameScreenEl.classList.add('hidden');
    lobbyScreenEl.classList.remove('hidden');
    lobbyMainStepEl.classList.remove('hidden');
    lobbyCountStepEl.classList.add('hidden');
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
            try {
              if (window.RummiOnline && window.RummiOnline.isAvailable()) {
                await window.RummiOnline.kickPlayer(currentRoomCode, idx);
              } else {
                roomPlayers.splice(idx, 1);
                roomPlayers = roomPlayers.map((pl, i) => ({ ...pl, name: `${i + 1}P` }));
                renderRoomSlots();
              }
            } catch {}
          } else {
            pendingKickIndex = idx;
            renderRoomSlots();
          }
        });
      }
      roomPlayerSlotsEl.appendChild(slot);
    });
    hostNicknameInput.classList.remove('hidden');
    hostNicknameInput.placeholder = t('nickPlaceholder');
    roomVisSwitchEl.classList.toggle('hidden', !isRoomHost);
    roomPublicBtn.classList.toggle('active', isRoomPublic);
    roomPrivateBtn.classList.toggle('active', !isRoomPublic);
    roomWaitingHintEl.classList.toggle('hidden', roomPlayers.length > 1);
    startOnlineGameBtn.disabled = !isRoomHost || roomPlayers.length < 2;
    startOnlineGameBtn.textContent = isRoomHost ? t('startGame') : t('waitingHost');
  }

  async function openCreateRoomModal() {
    const savedNick = getSavedNickname();
    hostNicknameInput.value = savedNick;
    roomPlayers = [{ name: '1P', nickname: savedNick }];
    isRoomHost = true;
    isRoomPublic = true;
    pendingKickIndex = null;
    shareFeedbackEl.textContent = '';
    shareFeedbackEl.className = 'room-feedback';

    if (window.RummiOnline && window.RummiOnline.isAvailable()) {
      roomCodeDisplayEl.textContent = '.....';
      renderRoomSlots();
      createRoomModal.classList.remove('hidden');
      try {
        const { roomCode } = await window.RummiOnline.createRoom(
          savedNick,
          isRoomPublic,
          handleOnlineRoomUpdate
        );
        currentRoomCode = roomCode;
        roomCodeDisplayEl.textContent = currentRoomCode;
      } catch (err) {
        shareFeedbackEl.textContent = err.message || 'Room error';
        shareFeedbackEl.className = 'room-feedback error';
      }
    } else {
      currentRoomCode = 'LOCAL';
      roomCodeDisplayEl.textContent = currentRoomCode;
      renderRoomSlots();
      createRoomModal.classList.remove('hidden');
    }
  }

  function updateLobbyPlayBtnLabel() {
    lobbyPlayBtn.dataset.i18n = lobbyMode === 'online' ? 'createRoom' : 'play';
    lobbyPlayBtn.textContent = t(lobbyPlayBtn.dataset.i18n);
  }

  modeLocalBtn.addEventListener('click', () => {
    lobbyMode = 'local';
    modeLocalBtn.classList.add('active');
    modeOnlineBtn.classList.remove('active');
    lobbyQuickJoinBtn.classList.add('hidden');
    lobbyJoinBtn.classList.add('hidden');
    lobbyFeedbackEl.textContent = '';
    updateLobbyPlayBtnLabel();
  });

  modeOnlineBtn.addEventListener('click', () => {
    lobbyMode = 'online';
    modeOnlineBtn.classList.add('active');
    modeLocalBtn.classList.remove('active');
    lobbyQuickJoinBtn.classList.remove('hidden');
    lobbyJoinBtn.classList.remove('hidden');
    lobbyFeedbackEl.textContent = '';
    updateLobbyPlayBtnLabel();
  });

  let quickJoinBusy = false;
  lobbyQuickJoinBtn.addEventListener('click', async () => {
    if (quickJoinBusy) return;
    if (!window.RummiOnline || !window.RummiOnline.isAvailable()) return;
    quickJoinBusy = true;
    lobbyFeedbackEl.textContent = '';
    try {
      const nick = getSavedNickname();
      const { roomCode } = await window.RummiOnline.joinRandomPublicRoom(nick, handleOnlineRoomUpdate);
      currentRoomCode = roomCode;
      roomCodeDisplayEl.textContent = roomCode;
      hostNicknameInput.value = nick;
      shareFeedbackEl.textContent = '';
      createRoomModal.classList.remove('hidden');
    } catch (err) {
      lobbyFeedbackEl.textContent = err.i18nKey ? t(err.i18nKey) : err.message || t('noPublicRooms');
      lobbyFeedbackEl.className = 'room-feedback error';
    } finally {
      quickJoinBusy = false;
    }
  });

  async function setRoomPublicState(pub) {
    if (!isRoomHost || isRoomPublic === pub) return;
    isRoomPublic = pub;
    renderRoomSlots();
    if (window.RummiOnline && window.RummiOnline.isAvailable() && currentRoomCode) {
      try {
        await window.RummiOnline.setRoomVisibility(currentRoomCode, isRoomPublic, roomPlayers.length);
      } catch {}
    }
  }

  roomPublicBtn.addEventListener('click', () => setRoomPublicState(true));
  roomPrivateBtn.addEventListener('click', () => setRoomPublicState(false));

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
      lobbyScreenEl.classList.add('hidden');
      gameScreenEl.classList.remove('hidden');
      startNewGame(Number(btn.dataset.startPlayers));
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
    if (window.RummiOnline && window.RummiOnline.isAvailable() && currentRoomCode) {
      window.RummiOnline.updatePlayerNickname(currentRoomCode, nick).catch(() => {});
    }
  });

  closeCreateRoomBtn.addEventListener('click', async () => {
    createRoomModal.classList.add('hidden');
    if (window.RummiOnline && currentRoomCode) {
      await window.RummiOnline.leaveRoom(currentRoomCode, isRoomHost);
    }
    currentRoomCode = '';
  });

  closeJoinRoomBtn.addEventListener('click', () => joinRoomModal.classList.add('hidden'));
  cancelJoinBtn.addEventListener('click', () => joinRoomModal.classList.add('hidden'));

  hostLeftExitBtn.addEventListener('click', () => {
    showLobbyScreen();
  });

  function flashIconSuccess(btn) {
    btn.classList.add('copied');
    setTimeout(() => btn.classList.remove('copied'), 1200);
  }

  copyCodeBtn.addEventListener('click', async () => {
    if (!currentRoomCode) return;
    try {
      await navigator.clipboard.writeText(currentRoomCode);
      flashIconSuccess(copyCodeBtn);
    } catch {}
  });

  shareRoomBtn.addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${currentRoomCode}`;
    const shareText = `RummiCard (${currentRoomCode})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'RummiCard', text: shareText, url: shareUrl });
        flashIconSuccess(shareRoomBtn);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      flashIconSuccess(shareRoomBtn);
    } catch {}
  });

  let startBusy = false;
  startOnlineGameBtn.addEventListener('click', async () => {
    if (!isRoomHost || roomPlayers.length < 2 || startBusy) return;
    if (window.RummiOnline && window.RummiOnline.isAvailable()) {
      startBusy = true;
      try {
        const { deck, players, startCards } = dealPlayers(roomPlayers);
        await window.RummiOnline.startOnlineGame(currentRoomCode, {
          deck,
          board: [],
          players,
          currentPlayerIndex: 0,
          turnCount: 1,
          lastMessageKey: 'gameStartLog',
          lastMessageParams: { n: players.length, cards: startCards },
          lastMessageType: 'info',
          winInfo: null,
        });
      } catch (err) {
        shareFeedbackEl.textContent = err.message || 'Start failed';
        shareFeedbackEl.className = 'room-feedback error';
      } finally {
        startBusy = false;
      }
    } else {
      createRoomModal.classList.add('hidden');
      lobbyScreenEl.classList.add('hidden');
      gameScreenEl.classList.remove('hidden');
      startNewGame(roomPlayers.length);
    }
  });

  joinRoomInput.addEventListener('input', () => {
    joinRoomInput.value = joinRoomInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });

  async function attemptJoinRoom(code) {
    if (!/^[A-Z0-9]{5}$/.test(code)) {
      joinRoomFeedbackEl.textContent = t('enterValidCode');
      joinRoomFeedbackEl.className = 'room-feedback error';
      return;
    }
    const nick = joinNicknameInput.value.trim().slice(0, 5);
    saveNickname(nick);
    currentRoomCode = code;
    if (window.RummiOnline && window.RummiOnline.isAvailable()) {
      joinRoomFeedbackEl.textContent = t('connecting', { code });
      joinRoomFeedbackEl.className = 'room-feedback';
      try {
        await window.RummiOnline.joinRoom(code, nick, handleOnlineRoomUpdate);
        joinRoomModal.classList.add('hidden');
        roomCodeDisplayEl.textContent = code;
        hostNicknameInput.value = nick;
        shareFeedbackEl.textContent = '';
        createRoomModal.classList.remove('hidden');
      } catch (err) {
        joinRoomFeedbackEl.textContent = err.i18nKey ? t(err.i18nKey) : err.message || 'Join failed';
        joinRoomFeedbackEl.className = 'room-feedback error';
      }
      return;
    }
    joinRoomFeedbackEl.textContent = t('connecting', { code });
  }

  confirmJoinBtn.addEventListener('click', () => {
    attemptJoinRoom(joinRoomInput.value.trim().toUpperCase());
  });

  goLobbyBtn.addEventListener('click', async () => {
    menuPanel.classList.add('hidden');
    if (state.isOnline && window.RummiOnline && state.onlineRoomCode) {
      await window.RummiOnline.leaveRoom(state.onlineRoomCode, isRoomHost);
    }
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
    const rows = Math.max(10, Math.ceil((window.innerHeight + 120) / 76));
    const cols = Math.max(12, Math.ceil((window.innerWidth + 120) / 56));
    for (let r = 0; r < rows; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'lobby-bg-row';
      for (let c = 0; c < cols; c++) {
        rowEl.appendChild(createCardElement(pool[idx++ % pool.length]));
      }
      lobbyBgPatternEl.appendChild(rowEl);
    }
  }

  let bgResizeTimer = null;
  window.addEventListener('resize', () => {
    if (lobbyScreenEl.classList.contains('hidden')) return;
    if (bgResizeTimer) clearTimeout(bgResizeTimer);
    bgResizeTimer = setTimeout(renderLobbyBackground, 180);
  });

  // Global Clicker Like button
  let baseLikes = 0;
  let pendingLikes = 0;
  let likeFlushTimer = null;

  function formatCompactCount(n) {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(n);
  }

  function renderLikeCount() {
    if (likeCountEl) {
      likeCountEl.textContent = formatCompactCount(baseLikes + pendingLikes);
    }
  }

  if (window.RummiOnline && window.RummiOnline.isAvailable()) {
    window.RummiOnline.subscribeLikes((serverLikes) => {
      baseLikes = serverLikes;
      renderLikeCount();
    });
  }

  if (likeBtn) {
    likeBtn.addEventListener('click', () => {
      pendingLikes += 1;
      renderLikeCount();
      likeBtn.classList.remove('pop');
      void likeBtn.offsetWidth;
      likeBtn.classList.add('pop');
      setTimeout(() => likeBtn.classList.remove('pop'), 120);

      if (likeFlushTimer) clearTimeout(likeFlushTimer);
      likeFlushTimer = setTimeout(() => {
        const delta = pendingLikes;
        pendingLikes = 0;
        likeFlushTimer = null;
        if (window.RummiOnline && window.RummiOnline.isAvailable()) {
          window.RummiOnline.incrementLikes(delta);
        } else {
          baseLikes += delta;
          renderLikeCount();
        }
      }, 300);
    });
  }

  // Bootstrap
  applySavedPrefs();
  I18N.applyDom();
  renderLobbyBackground();
  showLobbyScreen();

  const sharedRoomParam = new URLSearchParams(window.location.search).get('room');
  if (sharedRoomParam) {
    const cleanCode = sharedRoomParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (/^[A-Z0-9]{5}$/.test(cleanCode)) {
      lobbyMode = 'online';
      modeOnlineBtn.classList.add('active');
      modeLocalBtn.classList.remove('active');
      lobbyQuickJoinBtn.classList.remove('hidden');
      lobbyJoinBtn.classList.remove('hidden');
      updateLobbyPlayBtnLabel();
      joinNicknameInput.value = getSavedNickname();
      joinRoomInput.value = cleanCode;
      joinRoomModal.classList.remove('hidden');
      attemptJoinRoom(cleanCode);
    }
  }
})();
