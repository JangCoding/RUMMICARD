(function (root) {
  'use strict';

  const STORAGE_KEY = 'rummicard_lang';

  const DICT = {
    ko: {
      appTitle: '루미카드',
      appSub: '플레잉 카드 에디션',
      local: '로컬',
      online: '온라인',
      play: '시작',
      quickJoin: '랜덤 입장',
      join: '방 번호 입력',
      enterRoom: '입장하기',
      publicRoom: '공개방',
      privateRoom: '비공개방',
      noPublicRooms: '현재 열린 공개방이 없습니다.',
      selectPlayers: '인원 선택',
      back: '뒤로',
      deckCount: '남은 패 {n}',
      compact: '작게',
      actionPlay: '내기',
      actionUndo: '되돌리기',
      actionReset: '초기화',
      actionPass: '패스',
      actionDone: '완료',
      unregistered: '미등록',
      unregisteredPts: '미등록 ({pts}/12)',
      rules: '규칙 보기',
      dosMode: 'DOS 모드',
      toLobby: '메인으로',
      close: '닫기',
      cancel: '취소',
      copy: '복사',
      share: '공유하기',
      testJoin: '+ 테스트 입장',
      createRoom: '방 만들기',
      waitingRoom: '대기실',
      joinRoom: '방 참가',
      roomCode: '방 번호',
      playersLabel: '참가자',
      nickPlaceholderHost: '1P 닉네임 (최대 5자)',
      nickPlaceholder: '닉네임 (최대 5자)',
      joinDesc: '닉네임(최대 5자) 및 방 코드 입력',
      startGame: '게임 시작',
      waitingHost: '방장 대기 중...',
      waitingOthers: '다른 플레이어를 기다리는 중입니다 . . .',
      replay: '다시 하기',
      leave: '나가기',
      hostLeftTitle: '방장이 게임을 떠났습니다.',
      copiedCode: '방 번호가 복사되었습니다!',
      copiedLink: '방 링크가 복사되었습니다!',
      shareOpened: '공유 창을 열었습니다.',
      connecting: '[{code}] 연결 중...',
      enterValidCode: '5자리 숫자/영문 방 번호를 입력하세요.',
      kicked: '방에서 퇴장되었습니다.',
      roomNotFound: '존재하지 않는 방 번호입니다.',
      roomExpired: '시간이 지나 폐쇄된 방입니다.',
      roomStarted: '이미 게임이 시작된 방입니다.',
      roomFull: '방 정원(4명)이 가득 찼습니다.',
      waitingSuffix: '(대기)',
      playingTurn: '{name}\n플레이 중 . .',
      gameStartLog: '{n}인 시작 ({cards}장)',
      restartLog: '{n}인 재시작 ({cards}장)',
      resetLog: '{name} 초기화',
      passLog: '{name} 패스',
      timeoutLog: '시간 초과 ({name} 패스)',
      regLog: '{name} 등록 ({summary})',
      playLog: '{name} 내기 ({summary})',
      winNormal: '{name} 승리! (총 {turns}턴)',
      winRoyal: '{name} 로열 스트레이트 플러시 승리! (총 {turns}턴)',
      winStalemate: '{name} 판정 승리! ({pts}점 · 총 {turns}턴)',
      errNeedTwo: '최소 2장 이상 필요합니다.',
      errDuplicate: '중복된 카드가 있습니다.',
      errTwoJokerOnly: '조커만 2장으로는 낼 수 없습니다.',
      errTwoSameRank: '2장은 같은 숫자여야 합니다.',
      errShortSuit: '3~4장 스트레이트는 같은 문양이어야 합니다.',
      errInvalidMeld: '허용된 족보 조건에 맞지 않습니다.',
      errNoBoardTake: '테이블 카드를 손패로 가져올 수 없습니다.',
      errNeedOneCard: '손패에서 최소 1장 이상 내야 합니다.',
      errBoardMissing: '기존 테이블 카드는 바닥에 남아있어야 합니다.',
      errInvalidGroup: '테이블 {idx}번 묶음이 유효하지 않습니다: {reason}',
      errBeforeRegBoard: '첫 등록 전에는 기존 테이블 묶음을 수정할 수 없습니다.',
      errFirstRegTwoCard: '첫 등록 시에는 2 Card를 사용할 수 없습니다.',
      errFirstRegPoints: '첫 등록은 합계 12점 이상이어야 합니다. (현재 {pts}점)',
      errBoardLocked: '첫 등록 전에는 기존 테이블 카드를 옮길 수 없습니다.',
      errHandEmptyWin: '손패를 모두 냈습니다! 완료를 눌러 승리하세요.',
      meld_two_card: '2 Card',
      meld_three_card: '3 Card',
      meld_four_card: '4 Card',
      meld_short_straight: 'S-Straight',
      meld_long_straight: 'L-Straight',
      meld_full_house: 'Full House',
      meld_flush: 'Flush',
      meld_royal: 'Royal SF',
      rulesTitle: '루미카드 규칙 안내',
      ruleDeckTitle: '덱 / 시작패',
      ruleDeckDesc: '54장 (조커 2) · 1~3인 10장 / 4인 7장',
      ruleScoreTitle: '점수',
      ruleScoreDesc: 'A=1 · 2~10=숫자 · J=10 · Q=11 · K=12',
      ruleRegTitle: '첫 등록',
      ruleRegDesc: '합계 12점 이상 (2 Card 제외)',
      ruleJokerTitle: '조커',
      ruleJokerDesc: '모든 족보 가능 (조커 2장만 불가)',
      ruleMeldsTitle: '족보 안내 (기본 7종 + 특수 승리)',
      ruleNoFirstReg: '첫등록 불가',
      ruleInstantWin: '즉시 승리',
      rule2CardDesc: '같은 숫자 2장',
      rule3CardDesc: '같은 숫자 3장',
      rule4CardDesc: '같은 숫자 4장',
      ruleSStrDesc: '같은 문양 연속 3~4장 (A-2-3 / Q-K-A)',
      ruleLStrDesc: '문양 무관 연속 5장 이상',
      ruleFHDesc: '3 Card + 2 Card (총 5장)',
      ruleFlushDesc: '같은 문양 5장',
      ruleRoyalDesc: '조커 없이 동일 문양 10-J-Q-K-A',
    },
    en: {
      appTitle: 'RummiCard',
      appSub: 'Playing Card Edition',
      local: 'LOCAL',
      online: 'ONLINE',
      play: 'PLAY',
      quickJoin: 'Random Join',
      join: 'Enter Code',
      enterRoom: 'Join',
      publicRoom: 'Public',
      privateRoom: 'Private',
      noPublicRooms: 'No open public rooms.',
      selectPlayers: 'Players',
      back: 'BACK',
      deckCount: 'Deck {n}',
      compact: 'Mini',
      actionPlay: 'Play',
      actionUndo: 'Undo',
      actionReset: 'Reset',
      actionPass: 'Pass',
      actionDone: 'Done',
      unregistered: 'Unreg',
      unregisteredPts: 'Unreg ({pts}/12)',
      rules: 'Rules',
      dosMode: 'DOS Mode',
      toLobby: 'Lobby',
      close: 'Close',
      cancel: 'Cancel',
      copy: 'Copy',
      share: 'Share',
      testJoin: '+ Test Join',
      createRoom: 'CREATE ROOM',
      waitingRoom: 'WAITING ROOM',
      joinRoom: 'JOIN ROOM',
      roomCode: 'Room Code',
      playersLabel: 'PLAYERS',
      nickPlaceholderHost: '1P Nickname (max 5)',
      nickPlaceholder: 'Nickname (max 5)',
      joinDesc: 'Enter nickname (max 5) & 5-char code',
      startGame: 'START GAME',
      waitingHost: 'Waiting . . .',
      waitingOthers: 'Waiting for other players . . .',
      replay: 'REPLAY',
      leave: 'Leave',
      hostLeftTitle: 'The host has left the game.',
      copiedCode: 'Room code copied!',
      copiedLink: 'Room link copied!',
      shareOpened: 'Share dialog opened.',
      connecting: 'Connecting [{code}]...',
      enterValidCode: 'Enter a valid 5-character code.',
      kicked: 'Removed from room.',
      roomNotFound: 'Room not found.',
      roomExpired: 'Room expired.',
      roomStarted: 'Game already started.',
      roomFull: 'Room is full (max 4).',
      waitingSuffix: '(Wait)',
      playingTurn: '{name}\nPlaying . .',
      gameStartLog: '{n}P Start ({cards} cards)',
      restartLog: '{n}P Replay ({cards} cards)',
      resetLog: '{name} Reset',
      passLog: '{name} Pass',
      timeoutLog: 'Time out ({name} Pass)',
      regLog: '{name} Reg ({summary})',
      playLog: '{name} Play ({summary})',
      winNormal: '{name} Wins! ({turns} turns)',
      winRoyal: '{name} Royal SF Win! ({turns} turns)',
      winStalemate: '{name} Wins by Points! ({pts} pts · {turns} turns)',
      errNeedTwo: 'Need at least 2 cards.',
      errDuplicate: 'Duplicate cards found.',
      errTwoJokerOnly: 'Cannot form 2 Card with 2 Jokers alone.',
      errTwoSameRank: '2 Card must share the same rank.',
      errShortSuit: '3-4 card straight must share the same suit.',
      errInvalidMeld: 'Does not match any valid meld.',
      errNoBoardTake: 'Cannot take table cards back to hand.',
      errNeedOneCard: 'Play at least 1 card from hand.',
      errBoardMissing: 'Existing table cards must stay on table.',
      errInvalidGroup: 'Group {idx} is invalid: {reason}',
      errBeforeRegBoard: 'Cannot edit existing table groups before registration.',
      errFirstRegTwoCard: 'Cannot use 2 Card on first registration.',
      errFirstRegPoints: 'First registration needs 12+ pts (current: {pts}).',
      errBoardLocked: 'Cannot move existing table cards before registration.',
      errHandEmptyWin: 'Hand empty! Press Done to win.',
      meld_two_card: '2 Card',
      meld_three_card: '3 Card',
      meld_four_card: '4 Card',
      meld_short_straight: 'S-Straight',
      meld_long_straight: 'L-Straight',
      meld_full_house: 'Full House',
      meld_flush: 'Flush',
      meld_royal: 'Royal SF',
      rulesTitle: 'RummiCard Rules',
      ruleDeckTitle: 'Deck / Start',
      ruleDeckDesc: '54 cards (2 Jokers) · 1-3P: 10 / 4P: 7',
      ruleScoreTitle: 'Scoring',
      ruleScoreDesc: 'A=1 · 2-10=Face · J=10 · Q=11 · K=12',
      ruleRegTitle: 'First Reg',
      ruleRegDesc: '12+ points total (no 2 Card)',
      ruleJokerTitle: 'Joker',
      ruleJokerDesc: 'Valid in all melds (not 2 Jokers alone)',
      ruleMeldsTitle: 'Melds (7 Types + Special Win)',
      ruleNoFirstReg: 'No 1st Reg',
      ruleInstantWin: 'Instant Win',
      rule2CardDesc: '2 cards of same rank',
      rule3CardDesc: '3 cards of same rank',
      rule4CardDesc: '4 cards of same rank',
      ruleSStrDesc: '3-4 same suit in sequence (A-2-3 / Q-K-A)',
      ruleLStrDesc: '5+ any suit in sequence',
      ruleFHDesc: '3 Card + 2 Card (5 cards)',
      ruleFlushDesc: '5 cards of same suit',
      ruleRoyalDesc: '10-J-Q-K-A same suit, no Joker',
    },
  };

  let currentLang = 'ko';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'ko' || saved === 'en') currentLang = saved;
  } catch {}

  function t(key, params) {
    const table = DICT[currentLang] || DICT.ko;
    let str = table[key] !== undefined ? table[key] : DICT.ko[key] || key;
    if (params) {
      for (const k of Object.keys(params)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(params[k]));
      }
    }
    return str;
  }

  function getLang() {
    return currentLang;
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'ko';
    try {
      localStorage.setItem(STORAGE_KEY, currentLang);
    } catch {}
    document.documentElement.lang = currentLang;
    applyDom();
  }

  function applyDom() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.placeholder = t(el.dataset.i18nPlaceholder);
    });
    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.langBtn === currentLang);
    });
  }

  root.TrumiI18n = { t, getLang, setLang, applyDom };
})(window);
