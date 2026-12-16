(function (root) {
  'use strict';

  const firebaseConfig = {
    apiKey: 'AIzaSyDQlH9GI8MqOVGaPR2_Ew7Uqo5jno1rBNI',
    authDomain: 'rummicard.firebaseapp.com',
    databaseURL: 'https://rummicard-default-rtdb.firebaseio.com',
    projectId: 'rummicard',
    storageBucket: 'rummicard.firebasestorage.app',
    messagingSenderId: '477837929497',
    appId: '1:477837929497:web:20152903ff0b796f1c4e88',
  };

  let db = null;
  if (typeof firebase !== 'undefined') {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    if (typeof firebase.database === 'function') {
      db = firebase.database();
    }
  }

  function getClientId() {
    let id = sessionStorage.getItem('rummicard_client_id');
    if (!id) {
      id = 'c_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      sessionStorage.setItem('rummicard_client_id', id);
    }
    return id;
  }

  let roomRef = null;
  let roomListener = null;

  function detachRoom() {
    if (roomRef && roomListener) {
      roomRef.off('value', roomListener);
    }
    roomRef = null;
    roomListener = null;
  }

  const ROOM_TTL_MS = 60 * 60 * 1000; // 1시간 미활동 시 방 폐쇄

  function isRoomExpired(data) {
    const ts = data.lastActiveAt || data.createdAt || 0;
    return ts > 0 && Date.now() - ts > ROOM_TTL_MS;
  }

  async function createRoom(roomCode, nickname, onUpdate) {
    if (!db) throw new Error('Firebase Realtime Database가 초기화되지 않았습니다.');
    detachRoom();
    const clientId = getClientId();
    roomRef = db.ref(`rooms/${roomCode}`);
    const now = Date.now();
    await roomRef.set({
      hostId: clientId,
      status: 'waiting',
      createdAt: now,
      lastActiveAt: now,
      players: [{ id: clientId, name: '1P', nickname: nickname || '' }],
    });
    roomListener = (snap) => {
      const data = snap.val();
      if (data) onUpdate(data, clientId);
    };
    roomRef.on('value', roomListener);
    return clientId;
  }

  async function updateHostNickname(roomCode, nickname) {
    if (!db || !roomCode) return;
    await db.ref(`rooms/${roomCode}/players/0/nickname`).set(nickname || '');
  }

  async function joinRoom(roomCode, nickname, onUpdate) {
    if (!db) throw new Error('Firebase Realtime Database가 초기화되지 않았습니다.');
    detachRoom();
    const clientId = getClientId();
    const targetRef = db.ref(`rooms/${roomCode}`);
    const snap = await targetRef.once('value');
    const data = snap.val();

    if (!data) {
      throw new Error('존재하지 않는 방 번호입니다.');
    }

    if (isRoomExpired(data)) {
      await targetRef.remove();
      throw new Error('시간이 지나 폐쇄된 방입니다.');
    }

    const players = Array.isArray(data.players) ? data.players.slice() : [];
    let myIndex = players.findIndex((p) => p && p.id === clientId);

    if (myIndex === -1) {
      if (data.status !== 'waiting') {
        throw new Error('이미 게임이 시작된 방입니다.');
      }
      if (players.length >= 4) {
        throw new Error('방 정원(4명)이 가득 찼습니다.');
      }
      myIndex = players.length;
      players.push({ id: clientId, name: `${myIndex + 1}P`, nickname: nickname || '' });
      await targetRef.child('players').set(players);
      await targetRef.child('lastActiveAt').set(Date.now());
    } else if (nickname !== undefined) {
      await targetRef.child(`players/${myIndex}/nickname`).set(nickname || '');
      await targetRef.child('lastActiveAt').set(Date.now());
    }

    roomRef = targetRef;
    roomListener = (s) => {
      const val = s.val();
      if (val) onUpdate(val, clientId);
    };
    roomRef.on('value', roomListener);
    return { clientId, myIndex };
  }

  async function addTestPlayer(roomCode) {
    if (!db) return;
    const targetRef = db.ref(`rooms/${roomCode}/players`);
    const snap = await targetRef.once('value');
    const players = Array.isArray(snap.val()) ? snap.val().slice() : [];
    if (players.length >= 4) return;
    const idx = players.length;
    players.push({
      id: 'test_' + Math.random().toString(36).slice(2, 8),
      name: `${idx + 1}P`,
      nickname: '',
    });
    await targetRef.set(players);
  }

  async function kickPlayer(roomCode, playerIndex) {
    if (!db) return;
    const targetRef = db.ref(`rooms/${roomCode}/players`);
    const snap = await targetRef.once('value');
    const players = Array.isArray(snap.val()) ? snap.val().slice() : [];
    if (playerIndex <= 0 || playerIndex >= players.length) return;
    players.splice(playerIndex, 1);
    const relabeled = players.map((p, idx) => ({
      ...p,
      name: `${idx + 1}P`,
    }));
    await targetRef.set(relabeled);
  }

  async function startOnlineGame(roomCode, initialGameState) {
    if (!db) return;
    await db.ref(`rooms/${roomCode}`).update({
      status: 'playing',
      lastActiveAt: Date.now(),
      game: initialGameState,
    });
  }

  async function syncGameState(roomCode, gameState) {
    if (!db) return;
    await db.ref(`rooms/${roomCode}`).update({
      lastActiveAt: Date.now(),
      game: gameState,
    });
  }

  root.RummiOnline = {
    isAvailable: () => Boolean(db),
    getClientId,
    createRoom,
    updateHostNickname,
    joinRoom,
    addTestPlayer,
    kickPlayer,
    startOnlineGame,
    syncGameState,
    detachRoom,
  };
})(window);
