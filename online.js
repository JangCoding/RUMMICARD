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
  let auth = null;
  if (typeof firebase !== 'undefined') {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    if (typeof firebase.database === 'function') {
      db = firebase.database();
    }
    if (typeof firebase.auth === 'function') {
      auth = firebase.auth();
    }
  }

  let authPromise = null;
  function ensureAuth() {
    if (!auth) return Promise.resolve(getFallbackClientId());
    if (auth.currentUser) return Promise.resolve(auth.currentUser.uid);
    if (!authPromise) {
      authPromise = auth
        .signInAnonymously()
        .then((cred) => cred.user.uid)
        .catch(() => getFallbackClientId());
    }
    return authPromise;
  }

  function getFallbackClientId() {
    try {
      let id = sessionStorage.getItem('rummicard_client_id');
      if (!id) {
        id = 'c_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        sessionStorage.setItem('rummicard_client_id', id);
      }
      return id;
    } catch {
      return 'c_' + Math.random().toString(36).slice(2, 10);
    }
  }

  function generateUtcRoomCode() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const now = Date.now();
    const seed = (now ^ Math.floor(Math.random() * 0xfffff)) >>> 0;
    let val = seed;
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += alphabet[val % alphabet.length];
      val = Math.floor(val / alphabet.length) ^ ((now >> (i * 5)) & 0x1f);
    }
    return code;
  }

  const ROOM_TTL_MS = 15 * 60 * 1000;
  const HOST_GRACE_MS = 60 * 1000; // 60초 유예 (카톡 전환 등 대비)

  function isRoomExpired(data) {
    if (!data) return false;
    const ts = data.lastActiveAt || data.createdAt || 0;
    return ts > 0 && Date.now() - ts > ROOM_TTL_MS;
  }

  let roomRef = null;
  let roomListener = null;
  let connRef = null;
  let connListener = null;
  let activeDisconnectRef = null;

  function detachRoom() {
    if (activeDisconnectRef) {
      try {
        activeDisconnectRef.onDisconnect().cancel();
      } catch {}
      activeDisconnectRef = null;
    }
    if (connRef && connListener) {
      connRef.off('value', connListener);
    }
    connRef = null;
    connListener = null;

    if (roomRef && roomListener) {
      roomRef.off('value', roomListener);
    }
    roomRef = null;
    roomListener = null;
  }

  function attachHostDisconnect(targetRef) {
    if (!db) return;
    connRef = db.ref('.info/connected');
    connListener = (snap) => {
      if (snap.val() === true) {
        activeDisconnectRef = targetRef;
        targetRef.update({ hostDisconnectedAt: null }).catch(() => {});
        targetRef.onDisconnect().update({
          hostDisconnectedAt: firebase.database.ServerValue.TIMESTAMP,
        });
      }
    };
    connRef.on('value', connListener);
  }

  async function createRoom(nickname, onUpdate) {
    if (!db) throw new Error('Firebase Realtime Database not initialized');
    detachRoom();
    const clientId = await ensureAuth();
    const ts = firebase.database.ServerValue.TIMESTAMP;

    for (let attempt = 0; attempt < 3; attempt++) {
      const code = generateUtcRoomCode();
      const candidateRef = db.ref(`rooms/${code}`);
      const res = await candidateRef.transaction((current) => {
        if (current && !isRoomExpired(current) && current.status !== 'closed') {
          return; // abort collision
        }
        return {
          hostId: clientId,
          status: 'waiting',
          hostLeft: false,
          createdAt: ts,
          lastActiveAt: ts,
          players: [{ id: clientId, name: '1P', nickname: nickname || '' }],
        };
      });

      if (res.committed) {
        roomRef = candidateRef;
        attachHostDisconnect(roomRef);
        roomListener = (snap) => {
          const data = snap.val();
          if (data) onUpdate(data, clientId);
        };
        roomRef.on('value', roomListener);
        return { roomCode: code, clientId };
      }
    }
    throw new Error('Could not allocate room code');
  }

  async function updateHostNickname(roomCode, nickname) {
    if (!db || !roomCode) return;
    await db.ref(`rooms/${roomCode}`).update({
      'players/0/nickname': nickname || '',
      lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
    });
  }

  async function joinRoom(roomCode, nickname, onUpdate) {
    if (!db) throw new Error('Firebase Realtime Database not initialized');
    detachRoom();
    const clientId = await ensureAuth();
    const targetRef = db.ref(`rooms/${roomCode}`);

    let failKey = null;
    const res = await targetRef.transaction((data) => {
      if (!data || data.status === 'closed' || data.hostLeft) {
        failKey = 'roomNotFound';
        return;
      }
      if (isRoomExpired(data)) {
        failKey = 'roomExpired';
        return null; // remove expired room
      }
      const players = Array.isArray(data.players) ? data.players.slice() : [];
      let myIndex = players.findIndex((p) => p && p.id === clientId);

      if (myIndex === -1) {
        if (data.status !== 'waiting') {
          failKey = 'roomStarted';
          return;
        }
        if (players.length >= 4) {
          failKey = 'roomFull';
          return;
        }
        myIndex = players.length;
        players.push({ id: clientId, name: `${myIndex + 1}P`, nickname: nickname || '' });
      } else if (nickname !== undefined) {
        players[myIndex] = { ...players[myIndex], nickname: nickname || '' };
      }

      return {
        ...data,
        players,
        lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
      };
    });

    if (failKey) {
      const err = new Error(failKey);
      err.i18nKey = failKey;
      throw err;
    }
    if (!res.committed) {
      const err = new Error('roomNotFound');
      err.i18nKey = 'roomNotFound';
      throw err;
    }

    roomRef = targetRef;
    roomListener = (s) => {
      const val = s.val();
      if (val) {
        if (val.hostId === clientId && !connRef) {
          attachHostDisconnect(roomRef);
        }
        onUpdate(val, clientId);
      }
    };
    roomRef.on('value', roomListener);
    return { clientId };
  }

  async function kickPlayer(roomCode, playerIndex) {
    if (!db || !roomCode) return;
    await db.ref(`rooms/${roomCode}`).transaction((data) => {
      if (!data) return data;
      const players = Array.isArray(data.players) ? data.players.slice() : [];
      if (playerIndex <= 0 || playerIndex >= players.length) return data;
      players.splice(playerIndex, 1);
      const relabeled = players.map((p, idx) => ({ ...p, name: `${idx + 1}P` }));
      return {
        ...data,
        players: relabeled,
        lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
      };
    });
  }

  async function leaveRoom(roomCode, isHost) {
    if (!db || !roomCode) {
      detachRoom();
      return;
    }
    const clientId = await ensureAuth();
    const targetRef = db.ref(`rooms/${roomCode}`);
    detachRoom();
    try {
      if (isHost) {
        const snap = await targetRef.child('status').once('value');
        if (snap.val() === 'waiting') {
          await targetRef.remove();
        } else {
          await targetRef.update({
            hostLeft: true,
            status: 'closed',
            lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
          });
        }
      } else {
        await targetRef.transaction((data) => {
          if (!data || data.status !== 'waiting') return data;
          const players = Array.isArray(data.players) ? data.players.slice() : [];
          const next = players
            .filter((p) => p && p.id !== clientId)
            .map((p, idx) => ({ ...p, name: `${idx + 1}P` }));
          return { ...data, players: next };
        });
      }
    } catch {}
  }

  async function startOnlineGame(roomCode, initialGameState) {
    if (!db) return;
    await db.ref(`rooms/${roomCode}`).update({
      status: 'playing',
      hostLeft: false,
      lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
      game: initialGameState,
    });
  }

  async function syncGameState(roomCode, gameState) {
    if (!db) return;
    await db.ref(`rooms/${roomCode}`).update({
      lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
      game: gameState,
    });
  }

  function subscribeLikes(onUpdate) {
    if (!db) return;
    db.ref('stats/likes').on('value', (snap) => {
      const val = Number(snap.val()) || 0;
      onUpdate(val);
    });
  }

  function incrementLikes(delta) {
    if (!db || !delta) return;
    ensureAuth()
      .then(() => db.ref('stats/likes').set(firebase.database.ServerValue.increment(delta)))
      .catch(() => {});
  }

  root.RummiOnline = {
    isAvailable: () => Boolean(db),
    HOST_GRACE_MS,
    ensureAuth,
    createRoom,
    updateHostNickname,
    joinRoom,
    kickPlayer,
    leaveRoom,
    startOnlineGame,
    syncGameState,
    detachRoom,
    subscribeLikes,
    incrementLikes,
  };
})(window);
