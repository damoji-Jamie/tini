/* =====================================================================
   티니의 미적분 여행 — Firebase 서버 연결 (구글 앱스스크립트 대신)
   게임 코드는 예전처럼 gasCall('함수이름', ...)을 부르고,
   이 파일이 그 요청을 Firebase(로그인 + Firestore 저장소)로 처리해요.
   설정값은 firebase-config.js 에 넣어요.
   ===================================================================== */
(function () {
  const cfg = window.FIREBASE_CONFIG;
  if (typeof firebase === 'undefined' || !cfg || !cfg.apiKey || /여기에/.test(cfg.apiKey)) {
    console.warn('[티니] Firebase 설정이 없어서 혼자 하기 모드로 실행해요.');
    return;
  }
  firebase.initializeApp(cfg);
  const auth = firebase.auth();
  const db = firebase.firestore();

  /* 아이디(한글 가능)를 Firebase용 이메일로 바꿔요. 실제로 메일이 가지는 않아요. */
  const hex = s => Array.from(new TextEncoder().encode(s)).map(b => b.toString(16).padStart(2, '0')).join('');
  const idToEmail = id => 'u' + hex(id) + '@tini.example.com';
  /* Firebase는 비밀번호가 6자 이상이어야 해서, 4자 비밀번호도 쓸 수 있게 뒤에 고정 글자를 붙여요. */
  const fbPw = pw => pw + '#tini';
  const newToken = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

  let UID = null, MYID = null, TOKEN = null, kicked = false, lastMin = null;
  const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  let unsubs = [], lastPublic = '';
  const friendCbs = new Set();
  const FV = firebase.firestore.FieldValue, FP = firebase.firestore.FieldPath;

  /* ---------- 친구·대항전 정보: 반마다 문서 하나(board/2-2 …)에 모아 둬요 ----------
     예전에는 모든 학생 정보를 실시간으로 계속 받아서, 사람이 많으면 무료 사용량이 금방 바닥났어요.
     이제는 친구들 탭이나 🏆 대항전을 열 때만 반 문서 몇 개를 읽고, 90초 동안 다시 써요.
     카드 칸: n 닉네임 · p 공개 · s 별 · l 애정 · e 옷 · q 펫 · v 레벨 기록 · lk 내가 하트 준 친구 {uid: 시각} */
  const BOARD_TTL = 90 * 1000;
  let MYB = 'none', myCard = null, boardCache = null, boardLoading = null;
  const bidOf = cls => (typeof cls === 'string' && /^[0-9A-Za-z가-힣\-]{1,10}$/.test(cls)) ? cls : 'none';
  function loadBoard(force) {
    if (!force && boardCache && Date.now() - boardCache.at < BOARD_TTL) return Promise.resolve(boardCache.m);
    if (boardLoading) return boardLoading;
    boardLoading = db.collection('board').get().catch(e => { DIAG.board = '오류 ' + ((e && e.code) || e) + ' ' + stamp(); throw e; }).then(q => {
      DIAG.board = '정상 ' + q.size + '반 ' + stamp();
      const m = {};
      q.forEach(d => { const x = (d.data() || {}).m || {}; for (const u in x) m[u] = Object.assign({}, x[u], { b: d.id }); });
      if (UID && myCard) m[UID] = Object.assign({}, myCard, { b: MYB });   /* 내 카드는 내가 가진 게 가장 최신 */
      boardCache = { at: Date.now(), m }; return m;
    }).finally(() => { boardLoading = null; });
    return boardLoading;
  }
  /* 내 카드의 칸 몇 개만 바꿔요 (옷·레벨 기록 같은 묶음은 통째로 바꿔요) */
  async function writeCard(fields) {
    myCard = Object.assign(myCard || {}, fields);
    const ref = db.doc('board/' + MYB), args = [];
    for (const k in fields) args.push(new FP('m', UID, k), fields[k]);
    try { await ref.update(...args); }
    catch (e) { if (e && e.code === 'not-found') await ref.set({ m: { [UID]: fields } }, { merge: true }); else throw e; }
    if (boardCache) boardCache.m[UID] = Object.assign({}, myCard, { b: MYB });
  }
  const plain = o => (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  function cardFrom(json, stars) {
    let d = {}; try { d = JSON.parse(json || 'null') || {}; } catch (e) {}
    const st = num(stars !== undefined && stars !== null ? stars : Object.values(plain(d.stars)).reduce((a, x) => a + (+x || 0), 0));
    return { e: plain(d.equip), l: Math.max(0, num(d.love)), q: Array.isArray(d.pets) ? d.pets : null, v: plain(d.lvAt), s: Math.max(0, Math.min(200, st)) };
  }
  /* 로그인할 때 내 카드가 내 반 문서에 있는지 확인하고, 없으면 만들어요 */
  async function ensureCard(ud, saveData) {
    MYB = bidOf(ud.cls);
    const m = await loadBoard(true), c = m[UID];
    const base = Object.assign({ n: ud.nick || '', p: ud.pub !== false, lk: {} }, cardFrom(saveData && saveData.json, saveData && saveData.stars));
    if (c && c.b === MYB) { const { b, ...rest } = c; myCard = Object.assign({ lk: {} }, rest); }
    else {
      if (c && c.b !== MYB) { try { await db.doc('board/' + c.b).update(new FP('m', UID), FV.delete()); } catch (e) {} const { b, ...rest } = c; Object.assign(base, rest, { n: ud.nick || rest.n || '' }); }
      myCard = null; await writeCard(base);
    }
    lastPublic = JSON.stringify({ e: myCard.e, l: myCard.l, q: myCard.q, v: myCard.v, s: myCard.s });
  }

  const authReady = new Promise(res => { const off = auth.onAuthStateChanged(u => { off(); res(u); }); });

  /* ---------- 문제가 생기면 숨기지 않고 알려요 ---------- */
  const DIAG = { save: '-', board: '-', err: '' };
  const stamp = () => new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  const noted = {};
  function tell(key, msg, every) {   /* 같은 안내는 every(ms)에 한 번만 */
    if (noted[key] && Date.now() - noted[key] < (every || 600000)) return; noted[key] = Date.now();
    try { if (typeof toast === 'function') toast(msg); } catch (e) {}
  }
  /* 같은 브라우저의 다른 창에서 로그아웃하거나 다른 아이디로 로그인하면, 이 창은 저장을 못 해요 → 다시 로그인하게 해요 */
  auth.onAuthStateChanged(u => {
    if (UID && !kicked && (!u || u.uid !== UID)) { kicked = true; DIAG.err = '로그인 풀림 ' + stamp(); window.dispatchEvent(new Event('tini-kicked')); }
  });

  const fail = (msg, code) => ({ ok: false, msg, code });
  const authMsg = e => {
    const c = (e && e.code) || '';
    if (c === 'auth/email-already-in-use') return '이미 있는 아이디예요. 로그인을 눌러 주세요.';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return '아이디나 비밀번호가 맞지 않아요.';
    if (c === 'auth/too-many-requests') return '너무 여러 번 시도했어요. 잠시 후 다시 해 보세요.';
    if (c === 'auth/operation-not-allowed') return '선생님: Firebase에서 이메일/비밀번호 로그인을 켜 주세요.';
    if (c === 'auth/network-request-failed') return '연결이 잘 안 돼요. 잠시 후 다시 해 보세요.';
    return '잠시 문제가 생겼어요. 다시 해 보세요. (' + c + ')';
  };

  /* ---------- 실시간으로 지켜보는 건 '내 로그인 기기' 문서 하나뿐이에요 ---------- */
  function startWatch() {
    stopWatch();
    unsubs.push(db.doc('private/' + UID).onSnapshot(d => {
      const v = d.exists && d.data().session;
      if (v && TOKEN && v !== TOKEN && !kicked) { kicked = true; window.dispatchEvent(new Event('tini-kicked')); }
    }));
  }
  function stopWatch() { unsubs.forEach(f => f()); unsubs = []; }
  /* 다른 학생이 올린 값은 화면에 넣기 전에 안전한 글자만 남겨요 (닉네임에 코드를 넣는 공격 막기) */
  const escH = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = v => typeof v === 'string' ? v.replace(/[^\w:.\-가-힣]/g, '')
    : Array.isArray(v) ? v.map(clean)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [clean(k), clean(x)]))
    : typeof v === 'number' && isFinite(v) ? v : typeof v === 'boolean' ? v : null;
  const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
  function heartsTo(m, uid) { let n = 0, at = 0; for (const u in m) { const t = (m[u].lk || {})[uid]; if (t !== undefined) { n++; at = Math.max(at, num(t)); } } return [n, at]; }

  async function loadMine() {
    const [u, s] = await Promise.all([db.doc('users/' + UID).get(), db.doc('saves/' + UID).get()]);
    const ud = u.exists ? u.data() : {}, sd = s.exists ? s.data() : null;
    lastMin = sd ? (sd.playMin || 0) : 0;
    try { await ensureCard(ud, sd); } catch (e) { console.warn('[티니] 친구 카드 준비 오류', e); }
    return { nick: ud.nick || '', data: sd ? sd.json || null : null };
  }
  async function begin(user, id) {
    UID = user.uid; MYID = id; kicked = false; myCard = null; boardCache = null; MYB = 'none';
    /* 로그인 아이디는 본인과 선생님만 보는 private 문서에만 두고, 친구들이 보는 users 문서에서는 지워요 */
    await db.doc('private/' + UID).set({ id }, { merge: true });
    await db.doc('users/' + UID).set({ id: firebase.firestore.FieldValue.delete() }, { merge: true });
  }

  /* ---------- 예전 앱스스크립트 함수들 ---------- */
  const API = {
    async signup(id, pw, name) {
      let cred;
      try { cred = await auth.createUserWithEmailAndPassword(idToEmail(id), fbPw(pw)); }
      catch (e) { return fail(authMsg(e)); }
      TOKEN = newToken();
      await begin(cred.user, id);
      await db.doc('users/' + UID).set({ nick: '', pub: true, created: Date.now(), stars: 0, love: 0 }, { merge: true });
      await db.doc('private/' + UID).set({ session: TOKEN, created: Date.now() }, { merge: true });
      lastMin = 0;
      try { await ensureCard({ nick: '', pub: true }, null); } catch (e) { console.warn('[티니] 친구 카드 준비 오류', e); }
      startWatch();
      return { ok: true, token: TOKEN, nick: '', data: null };
    },
    async login(id, pw) {
      let cred;
      try { cred = await auth.signInWithEmailAndPassword(idToEmail(id), fbPw(pw)); }
      catch (e) { return fail(authMsg(e)); }
      TOKEN = newToken();
      await begin(cred.user, id);
      await db.doc('private/' + UID).set({ session: TOKEN, lastLogin: Date.now() }, { merge: true });
      const mine = await loadMine();
      startWatch();
      return { ok: true, token: TOKEN, nick: mine.nick, data: mine.data };
    },
    async resume(id, token) {
      const user = await authReady;
      if (!user) return fail('다시 로그인해 주세요.');
      const p = await db.doc('private/' + user.uid).get();
      if (!p.exists || p.data().session !== token) { await auth.signOut(); return fail('다른 기기에서 로그인했어요. 다시 로그인해 주세요.'); }
      TOKEN = token;
      await begin(user, id);
      const mine = await loadMine();
      startWatch();
      return { ok: true, nick: mine.nick, data: mine.data };
    },
    async saveGame(id, token, json, coins, stars, byW, playMin, report) {
      if (!UID) return fail('로그인이 필요해요.', 'session');
      if (kicked) return fail('다른 기기에서 로그인했어요.', 'session');
      const cu = auth.currentUser;
      if (!cu || cu.uid !== UID) { kicked = true; DIAG.err = '로그인 풀림 ' + stamp(); return fail('로그인이 풀렸어요. 다시 로그인해 주세요.', 'session'); }
      try {
        await db.doc('saves/' + UID).set({ json, coins, stars: Math.max(0, Math.min(200, num(stars))), byWorld: byW, playMin, report: report || null, at: Date.now() });
      } catch (e) {
        const c = (e && e.code) || String(e); DIAG.save = '실패 ' + c + ' ' + stamp(); DIAG.err = c;
        if (c === 'resource-exhausted') tell('quota', '오늘 서버 사용량이 다 차서 저장이 잠시 멈췄어요. 기록은 이 기기에 남아 있다가 나중에 자동으로 올라가요. 선생님께 알려 주세요.');
        else if (c === 'unauthenticated') { kicked = true; return fail('로그인이 풀렸어요. 다시 로그인해 주세요.', 'session'); }
        else tell('save', '기록이 서버에 저장되지 않고 있어요. 선생님께 알려 주세요. (' + c + ')');
        throw e;   /* 게임이 잠시 뒤 다시 저장해요 */
      }
      DIAG.save = '정상 ' + stamp();
      /* 날짜별 학습 시간: 지난번 저장보다 늘어난 분만큼 오늘 칸에 더해요 */
      try {
        if (lastMin !== null && playMin > lastMin) {
          const add = Math.min(playMin - lastMin, 60), d = today();
          await db.doc('daily/' + UID + '_' + d).set({ uid: UID, id: MYID, date: d, min: FV.increment(add), at: Date.now() }, { merge: true });
        }
        if (playMin > (lastMin || 0)) lastMin = playMin;
      } catch (e) { console.warn('[티니] 학습 시간 저장 오류', e); }
      /* 친구들 탭·대항전에 보이는 정보는 바뀌었을 때만 내 반 문서에 올려요 */
      const pub = cardFrom(json, stars), key = JSON.stringify(pub);
      if (key !== lastPublic) { try { await writeCard(pub); lastPublic = key; } catch (e) { DIAG.err = 'card ' + ((e && e.code) || e); console.warn('[티니] 친구 카드 저장 오류', e); } }
      return { ok: true };
    },
    async setNickname(id, token, n) {
      if (!UID) return fail('다시 로그인해 주세요.', 'session');
      const key = n.toLowerCase();
      try {
        await db.runTransaction(async t => {
          const ref = db.doc('nicks/' + key), s = await t.get(ref);
          if (s.exists && s.data().uid !== UID) throw { taken: true };
          const u = await t.get(db.doc('users/' + UID));
          const old = u.exists && u.data().nick;
          t.set(ref, { uid: UID });
          if (old && old.toLowerCase() !== key) t.delete(db.doc('nicks/' + old.toLowerCase()));
          t.set(db.doc('users/' + UID), { nick: n }, { merge: true });
        });
      } catch (e) {
        if (e && e.taken) return fail('다른 친구가 이미 쓰고 있는 닉네임이에요. 다른 닉네임을 정해 주세요.');
        console.error('[티니] 닉네임 저장 오류', e);
        if (e && e.code === 'resource-exhausted') return fail('오늘 서버 사용량이 다 찼어요. 선생님께 알려 주세요. (오후 5시 이후에 다시 돼요)');
        return fail('닉네임을 저장하지 못했어요. 선생님께 알려 주세요: ' + ((e && (e.code || e.message)) || e));
      }
      try { await writeCard({ n }); } catch (e) { console.warn('[티니] 친구 카드 저장 오류', e); }
      return { ok: true, nick: n };
    },
    async listFriends() {
      if (!UID) return fail('다시 로그인해 주세요.', 'session');
      const m = await loadBoard();
      const pub = !myCard || myCard.p !== false;
      /* 친구들 탭에는 로그인 아이디 대신 내부 번호(uid)를 써요. 내 줄만 내 아이디로 보여 줘요 */
      const list = Object.keys(m).filter(u => m[u].n && m[u].p !== false).map(u => {
        const d = m[u], [hn, hAt] = heartsTo(m, u);
        return { id: u === UID ? MYID : u, nick: escH(d.n), eq: clean(d.e) || {}, love: num(d.l), pets: clean(d.q), lvAt: clean(d.v) || {},
          stars: num(d.s), hearts: hn, hAt };
      });
      const liked = Object.keys((myCard && myCard.lk) || {}).filter(u => m[u]);
      return { ok: true, list, liked, pub };
    },
    async toggleHeart(id, token, targetId) {
      if (!UID) return fail('다시 로그인해 주세요.', 'session');
      const m = await loadBoard();
      const to = targetId === MYID ? UID : (m[targetId] ? targetId : null);
      if (!to) return fail('지금은 하트를 줄 수 없는 친구예요.');
      if (to === UID) return fail('내 티니에게는 하트를 줄 수 없어요.');
      if (!myCard) await writeCard({ lk: {} });
      const lk = Object.assign({}, myCard.lk || {}), on = lk[to] === undefined;
      if (on) lk[to] = Date.now(); else delete lk[to];
      await db.doc('board/' + MYB).update(new FP('m', UID, 'lk', to), on ? lk[to] : FV.delete());
      myCard.lk = lk; m[UID] = Object.assign({}, myCard, { b: MYB });
      return { ok: true, on, hearts: heartsTo(m, to)[0] };
    },
    async setPublic(id, token, on) {
      if (!UID) return fail('다시 로그인해 주세요.', 'session');
      await db.doc('users/' + UID).set({ pub: !!on }, { merge: true });
      try { await writeCard({ p: !!on }); } catch (e) { console.warn('[티니] 친구 카드 저장 오류', e); }
      return { ok: true };
    },
    /* 학급 대항전: 우리 반 고르기 (처음 한 번). 내 카드도 그 반 문서로 옮겨요 */
    async setClass(cls) {
      if (!UID) return fail('다시 로그인해 주세요.', 'session');
      const nb = bidOf(cls); if (nb === 'none') return fail('반을 다시 골라 주세요.');
      await db.doc('users/' + UID).set({ cls }, { merge: true });
      const card = Object.assign({}, myCard || {}), ob = MYB;
      if (ob !== nb) {
        MYB = nb; myCard = null; await writeCard(card);
        try { await db.doc('board/' + ob).update(new FP('m', UID), FV.delete()); } catch (e) {}
      }
      return { ok: true };
    },
    async buySnack(id, token, item) {
      if (!UID) return fail('다시 로그인해 주세요.', 'session');
      const code = 'T-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      await db.collection('snacks').add({ uid: UID, id: MYID, item, code, at: Date.now(), when: new Date().toLocaleString('ko-KR') });
      return { ok: true, code };
    },
    async logRun(id, token, r) {
      if (!UID) return fail('로그인이 필요해요.', 'session');
      await db.collection('logs').add(Object.assign({ uid: UID, id: MYID, at: Date.now(), date: today() }, r));
      return { ok: true };
    },
    /* 로그인한 학생이 스스로 비밀번호 바꾸기 (지금 비밀번호를 한 번 더 확인해요) */
    async changePassword(oldPw, newPw) {
      const u = auth.currentUser;
      if (!u || !MYID) return fail('다시 로그인해 주세요.', 'session');
      if (!newPw || newPw.length < 6) return fail('새 비밀번호는 6자 이상으로 정해 주세요.');
      if (newPw.length > 30) return fail('새 비밀번호는 30자까지 쓸 수 있어요.');
      try { await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(idToEmail(MYID), fbPw(oldPw || ''))); }
      catch (e) { return fail(/invalid-credential|wrong-password|invalid-login|user-mismatch/.test((e && e.code) || '') ? '지금 비밀번호가 맞지 않아요.' : authMsg(e)); }
      try { await u.updatePassword(fbPw(newPw)); }
      catch (e) { return fail(authMsg(e)); }
      return { ok: true };
    },
    async reportBug(id, token, text, ctx) {
      if (!auth.currentUser) return fail('로그인한 뒤에 보낼 수 있어요.');
      /* 기기 정보는 브라우저 종류만 남겨요 */
      const ua = navigator.userAgent, br = /Edg\//.test(ua) ? 'Edge' : /Whale/.test(ua) ? 'Whale' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : '기타';
      const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'ChromeOS' : '기타';
      ctx = (String(ctx || '').split(ua.slice(0, 140)).join(br + ' · ' + os) + '\n서버: 저장 ' + DIAG.save + ' · 친구 ' + DIAG.board + (DIAG.err ? ' · 최근 오류 ' + DIAG.err : '')).slice(0, 3000);
      text = String(text || '').slice(0, 1000);
      await db.collection('bugs').add({ uid: auth.currentUser.uid, id: id || MYID || '', text, ctx, at: Date.now(), when: new Date().toLocaleString('ko-KR') });
      return { ok: true };
    }
  };

  window.TINI_FB = {
    ready: true,
    call(fn, ...args) { if (!API[fn]) return Promise.reject(new Error('없는 함수: ' + fn)); return API[fn](...args).catch(e => { console.error('[티니] ' + fn + ' 오류', e); throw e; }); },
    /* 예전 실시간 갱신 자리 (이제는 탭을 열 때 새로 읽어요) */
    watchFriends(cb) { friendCbs.add(cb); return () => friendCbs.delete(cb); },
    /* 🏆 대항전에서 반별 카드를 읽을 때 (90초 동안 재사용) */
    board(force) { return UID ? loadBoard(force) : Promise.resolve({}); },
    myUid() { return UID; },
    diag() { return Object.assign({}, DIAG); },
    async signOut() { stopWatch(); UID = MYID = TOKEN = null; myCard = null; boardCache = null; MYB = 'none'; kicked = false; try { await auth.signOut(); } catch (e) {} }
  };
})();
