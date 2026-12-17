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
  let activePublicDisconnectRef = null;

  function detachRoom() {
    if (activeDisconnectRef) {
      try {
        activeDisconnectRef.onDisconnect().cancel();
      } catch {}
      activeDisconnectRef = null;
    }
    if (activePublicDisconnectRef) {
      try {
        activePublicDisconnectRef.onDisconnect().cancel();
      } catch {}
      activePublicDisconnectRef = null;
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

  function attachHostDisconnect(targetRef, roomCode) {
    if (!db) return;
    connRef = db.ref('.info/connected');
    connListener = (snap) => {
      if (snap.val() === true) {
        activeDisconnectRef = targetRef;
        targetRef.update({ hostDisconnectedAt: null }).catch(() => {});
        targetRef.onDisconnect().update({
          hostDisconnectedAt: firebase.database.ServerValue.TIMESTAMP,
        });
        if (roomCode) {
          const pubRef = db.ref(`publicRooms/${roomCode}`);
          activePublicDisconnectRef = pubRef;
          pubRef.onDisconnect().remove();
        }
      }
    };
    connRef.on('value', connListener);
  }

  async function syncPublicIndex(roomCode, isPublic, status, playerCount) {
    if (!db || !roomCode) return;
    const pubRef = db.ref(`publicRooms/${roomCode}`);
    if (isPublic && status === 'waiting' && playerCount < 4) {
      await pubRef.set({
        playerCount,
        lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
      });
    } else {
      await pubRef.remove();
    }
  }

  async function createRoom(nickname, isPublic, onUpdate) {
    if (!db) throw new Error('Firebase Realtime Database not initialized');
    detachRoom();
    const clientId = await ensureAuth();
    const ts = firebase.database.ServerValue.TIMESTAMP;

    for (let attempt = 0; attempt < 3; attempt++) {
      const code = generateUtcRoomCode();
      const candidateRef = db.ref(`rooms/${code}`);
      const res = await candidateRef.transaction((current) => {
        if (current && !isRoomExpired(current) && current.status !== 'closed') {
          return;
        }
        return {
          hostId: clientId,
          status: 'waiting',
          isPublic: Boolean(isPublic),
          hostLeft: false,
          createdAt: ts,
          lastActiveAt: ts,
          players: [{ id: clientId, name: '1P', nickname: nickname || '' }],
        };
      });

      if (res.committed) {
        roomRef = candidateRef;
        attachHostDisconnect(roomRef, code);
        await syncPublicIndex(code, Boolean(isPublic), 'waiting', 1);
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

  async function setRoomVisibility(roomCode, isPublic, playerCount) {
    if (!db || !roomCode) return;
    await db.ref(`rooms/${roomCode}`).update({
      isPublic: Boolean(isPublic),
      lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
    });
    await syncPublicIndex(roomCode, Boolean(isPublic), 'waiting', playerCount);
  }

  async function updatePlayerNickname(roomCode, nickname) {
    if (!db || !roomCode) return;
    const clientId = await ensureAuth();
    const targetRef = db.ref(`rooms/${roomCode}`);
    await targetRef.transaction((data) => {
      if (!data || !Array.isArray(data.players)) return data;
      const idx = data.players.findIndex((p) => p && p.id === clientId);
      if (idx === -1) return data;
      const players = data.players.slice();
      players[idx] = { ...players[idx], nickname: nickname || '' };
      return {
        ...data,
        players,
        lastActiveAt: firebase.database.ServerValue.TIMESTAMP,
      };
    });
  }

  async function joinRoom(roomCode, nickname, onUpdate) {
    if (!db) throw new Error('Firebase Realtime Database not initialized');
    detachRoom();
    const clientId = await ensureAuth();
    const targetRef = db.ref(`rooms/${roomCode}`);

    // Populate RTDB local cache before transaction so initial callback doesn't receive null
    const cacheSync = () => {};
    targetRef.on('value', cacheSync);
    await targetRef.once('value');

    let failKey = null;
    let res;
    try {
      res = await targetRef.transaction((data) => {
        failKey = null;
        if (!data || data.status === 'closed' || data.hostLeft) {
          failKey = 'roomNotFound';
          return;
        }
        if (isRoomExpired(data)) {
          failKey = 'roomExpired';
          return null;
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
    } finally {
      targetRef.off('value', cacheSync);
    }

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

    const finalRoom = res.snapshot.val();
    if (finalRoom) {
      syncPublicIndex(roomCode, Boolean(finalRoom.isPublic), finalRoom.status, finalRoom.players.length).catch(() => {});
    }

    roomRef = targetRef;
    roomListener = (s) => {
      const val = s.val();
      if (val) {
        if (val.hostId === clientId && !connRef) {
          attachHostDisconnect(roomRef, roomCode);
        }
        onUpdate(val, clientId);
      }
    };
    roomRef.on('value', roomListener);
    return { clientId };
  }

  async function joinRandomPublicRoom(nickname, onUpdate) {
    if (!db) throw new Error('Firebase Realtime Database not initialized');
    const snap = await db.ref('publicRooms').once('value');
    const map = snap.val();
    if (!map) {
      const err = new Error('noPublicRooms');
      err.i18nKey = 'noPublicRooms';
      throw err;
    }

    const candidates = Object.entries(map)
      .filter(([, meta]) => meta && !isRoomExpired(meta) && (meta.playerCount || 0) < 4)
      .map(([code]) => code);

    // Shuffle candidates
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    for (const code of candidates) {
      try {
        await joinRoom(code, nickname, onUpdate);
        return { roomCode: code };
      } catch {
        // Stale or full; clean up index entry if expired/missing and try next
        db.ref(`publicRooms/${code}`).remove().catch(() => {});
      }
    }

    const err = new Error('noPublicRooms');
    err.i18nKey = 'noPublicRooms';
    throw err;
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
        await db.ref(`publicRooms/${roomCode}`).remove();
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
        const txRes = await targetRef.transaction((data) => {
          if (!data || data.status !== 'waiting') return data;
          const players = Array.isArray(data.players) ? data.players.slice() : [];
          const next = players
            .filter((p) => p && p.id !== clientId)
            .map((p, idx) => ({ ...p, name: `${idx + 1}P` }));
          return { ...data, players: next };
        });
        const updated = txRes && txRes.snapshot && txRes.snapshot.val();
        if (updated) {
          await syncPublicIndex(roomCode, Boolean(updated.isPublic), updated.status, (updated.players || []).length);
        }
      }
    } catch {}
  }

  async function startOnlineGame(roomCode, initialGameState) {
    if (!db) return;
    await db.ref(`publicRooms/${roomCode}`).remove().catch(() => {});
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
    setRoomVisibility,
    updatePlayerNickname,
    joinRoom,
    joinRandomPublicRoom,
    kickPlayer,
    leaveRoom,
    startOnlineGame,
    syncGameState,
    detachRoom,
    subscribeLikes,
    incrementLikes,
  };
})(window);
