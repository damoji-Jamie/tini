/* =====================================================================
   티니의 미적분 여행 — 하루 학습 시간 제한
   학생 아이디마다 하루에 LIMIT_MIN 분까지만 게임을 할 수 있어요.
   - 시간은 게임 화면을 실제로 쓰고 있을 때만 세요. (2분 넘게 아무것도 안 하거나 다른 탭에 있으면 멈춤)
   - 기기를 바꾸거나 새로고침해도 Firebase에 저장된 오늘 학습 시간부터 이어서 세요.
   - 날짜가 바뀌면(자정) 다시 0분부터 시작해요.
   ===================================================================== */
(function () {
  const LIMIT_MIN = 120;            // 하루 최대 학습 시간(분). 예: 90으로 바꾸면 1시간 30분
  const FREE_IDS = ['teacher'];     // 시간 제한 없이 쓰는 아이디

  const FB = window.TINI_FB;
  if (!FB || !FB.ready || typeof firebase === 'undefined') return;
  const db = firebase.firestore(), auth = firebase.auth();

  const today = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
  const limitText = () => { const h = Math.floor(LIMIT_MIN / 60), m = LIMIT_MIN % 60; return (h ? h + '시간' : '') + (h && m ? ' ' : '') + (m ? m + '분' : ''); };
  const doneMsg = () => '오늘 공부 시간 ' + limitText() + '을 다 썼어요. 내일 다시 만나요!';

  let on = false, day = null, baseMin = 0, ms = 0, warned = 0, done = false;

  /* 오늘 이미 공부한 시간(분) — 게임이 저장하는 daily 기록에서 읽어요 */
  async function usedMin() {
    const u = auth.currentUser; if (!u) return 0;
    try { const d = await db.doc('daily/' + u.uid + '_' + today()).get(); return d.exists ? (d.data().min || 0) : 0; }
    catch (e) { return 0; } /* 오늘 기록이 아직 없으면 0분 */
  }

  /* 로그인·가입·자동 로그인 직후에 오늘 시간을 확인해요 */
  const call = FB.call.bind(FB);
  FB.call = async function (fn, ...args) {
    const r = await call(fn, ...args);
    if ((fn === 'login' || fn === 'signup' || fn === 'resume') && r && r.ok) {
      if (FREE_IDS.includes(args[0])) { on = false; return r; }
      const m = await usedMin();
      if (m >= LIMIT_MIN) { on = false; return { ok: false, msg: doneMsg() }; }
      on = true; day = today(); baseMin = m; ms = 0; warned = 0; done = false;
    }
    return r;
  };
  const signOut = FB.signOut.bind(FB);
  FB.signOut = function () { on = false; return signOut(); };

  /* 게임을 실제로 하고 있는 시간만 세요 */
  let lastAct = Date.now(), last = Date.now();
  ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'].forEach(ev => window.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true, capture: true }));
  setInterval(() => {
    const now = Date.now(), dt = Math.min(now - last, 20000); last = now;
    if (!on || done) return;
    if (today() !== day) { day = today(); baseMin = 0; ms = 0; warned = 0; }
    if (document.visibilityState !== 'visible' || now - lastAct > 120000) return;
    ms += dt;
    const left = LIMIT_MIN - (baseMin + ms / 60000);
    if (left <= 0) return stop();
    if (left <= 10 && warned < 1) { warned = 1; note('오늘 공부 시간이 10분 남았어요.'); }
    else if (left <= 1 && warned < 2) { warned = 2; note('1분 뒤에 오늘 공부가 끝나요. 하던 미션을 마무리해요!'); }
  }, 10000);

  function note(t) { try { if (typeof toast === 'function') return toast(t); } catch (e) {} }

  /* 시간이 다 되면 기록을 저장하고 화면을 막아요. 새로고침해도 오늘은 다시 들어갈 수 없어요. */
  function stop() {
    done = true; on = false;
    try { if (typeof persist === 'function') persist(); if (typeof gasFlush === 'function') gasFlush(); } catch (e) {}
    const d = document.createElement('div');
    d.setAttribute('role', 'alertdialog');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:rgba(30,28,40,.72);backdrop-filter:blur(4px)';
    d.innerHTML = '<div style="max-width:360px;width:100%;background:#fff;color:#2b2a28;border-radius:20px;padding:28px 24px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.3);font-size:16px;line-height:1.6">'
      + '<div style="font-size:44px;line-height:1">🌙</div>'
      + '<h2 style="margin:12px 0 6px;font-size:22px">오늘은 여기까지!</h2>'
      + '<p style="margin:0">' + doneMsg() + '</p>'
      + '<p style="margin:12px 0 0;font-size:13px;color:#6e6a62">기록은 저장됐어요. 내일 다시 로그인하면 이어서 할 수 있어요.</p></div>';
    ['pointerdown', 'keydown', 'touchstart', 'click'].forEach(ev => d.addEventListener(ev, e => e.stopPropagation(), true));
    document.body.appendChild(d);
  }
})();
