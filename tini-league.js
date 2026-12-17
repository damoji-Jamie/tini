/* =====================================================================
   티니의 미적분 여행 — 학급 대항전
   - 학생은 처음 로그인할 때 우리 반을 한 번 골라요. (바꾸는 건 선생님 기록 화면에서)
   - 오른쪽 아래 🏆 버튼: 반마다 모은 별 합계, 공동 목표 달성률, 순위, 우리 반에서 별 많이 모은 친구
   - 학급 목록·목표 별 수·순위 기준은 선생님 기록 화면의 '학급 대항전' 탭에서 바꿔요.
   ===================================================================== */
(function () {
  const DEFAULT = { classes: ['2-2', '2-5', '2-8', '2-11'], goal: 300, rank: 'total' };
  const FREE_IDS = ['teacher'];     // 대항전에 들어가지 않는 아이디

  const FB = window.TINI_FB;
  if (!FB || !FB.ready || typeof firebase === 'undefined') return;
  const db = firebase.firestore(), auth = firebase.auth();
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const note = t => { try { if (typeof toast === 'function') toast(t); } catch (e) {} };

  let me = null, cfg = Object.assign({}, DEFAULT), btn = null, styled = false;

  let cfgAt = 0;
  async function loadCfg() {
    if (Date.now() - cfgAt < 90000) return;   /* 설정은 90초 동안 다시 쓰기 */
    try { const d = await db.doc('config/league').get(); cfg = Object.assign({}, DEFAULT, d.exists ? d.data() : {}); cfgAt = Date.now(); } catch (e) {}
    if (!Array.isArray(cfg.classes) || !cfg.classes.length) cfg.classes = DEFAULT.classes;
  }

  /* 로그인·가입·자동 로그인이 끝나면 우리 반이 정해졌는지 확인해요 */
  const call = FB.call.bind(FB);
  FB.call = async function (fn, ...args) {
    const r = await call(fn, ...args);
    if ((fn === 'login' || fn === 'signup' || fn === 'resume') && r && r.ok && auth.currentUser) {
      if (FREE_IDS.includes(args[0])) { me = null; sync(); }
      else { me = { uid: auth.currentUser.uid, id: args[0], cls: null }; setTimeout(init, 700); }
    }
    return r;
  };
  const signOut = FB.signOut.bind(FB);
  FB.signOut = function () { me = null; close(); sync(); return signOut(); };

  async function init() {
    if (!me) return;
    style(); await loadCfg();
    try { const u = await db.doc('users/' + me.uid).get(); me && (me.cls = u.exists ? (u.data().cls || null) : null); } catch (e) {}
    if (!me) return;
    if (!me.cls) picker(); else sync();
  }

  /* ---------- 화면 조각 ---------- */
  function style() {
    if (styled) return; styled = true;
    const s = document.createElement('style');
    s.textContent = `
.lg-btn{position:fixed;right:10px;z-index:12;height:42px;padding:0 14px;border-radius:21px;background:var(--paper,#FFFCF5);border:2.5px solid var(--wood-edge,#B98E63);box-shadow:0 3px 0 var(--wood-edge,#B98E63);font-family:var(--f-display,sans-serif);font-size:16px;color:var(--ink,#5B4535);cursor:pointer;opacity:.95}
.lg-btn[hidden]{display:none}
.lg-ov{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:16px;background:rgba(91,69,53,.4)}
.lg-card{width:100%;max-width:440px;max-height:calc(100dvh - 32px);overflow:auto;background:var(--paper,#FFFCF5);border:3px solid var(--wood-edge,#B98E63);border-radius:22px;box-shadow:0 5px 0 var(--wood-dark,#8C6445);padding:20px 18px;color:var(--ink,#5B4535);font-family:var(--f-body,sans-serif)}
.lg-card h2{margin:0 0 4px;font-family:var(--f-display,sans-serif);font-weight:400;font-size:24px;text-align:center}
.lg-sub{margin:0 0 14px;text-align:center;color:var(--ink-soft,#8E7766);font-size:14px;line-height:1.5}
.lg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:14px}
.lg-cls{height:60px;border-radius:14px;border:2.5px solid var(--wood-edge,#B98E63);background:#fff;font-family:var(--f-display,sans-serif);font-size:22px;color:inherit;cursor:pointer}
.lg-cls.on{background:var(--coin-soft,#FFF2CC);border-color:#C99317;box-shadow:0 3px 0 #C99317}
.lg-go{width:100%;height:50px;border-radius:14px;border:2.5px solid var(--wood-dark,#8C6445);background:var(--wood-edge,#B98E63);color:#fff;font-family:var(--f-display,sans-serif);font-size:18px;cursor:pointer}
.lg-go:disabled{opacity:.5;cursor:default}
.lg-msg{min-height:1.3em;margin:8px 0 0;text-align:center;color:var(--bad,#D25A4B);font-size:14px}
.lg-row{display:grid;grid-template-columns:34px minmax(0,1fr);gap:4px 10px;align-items:center;padding:12px;border:2.5px solid var(--wood-edge,#B98E63);border-radius:16px;background:#fff;margin-bottom:10px}
.lg-row.me{background:var(--coin-soft,#FFF2CC);border-color:#C99317}
.lg-rk{grid-row:1/3;font-size:26px;text-align:center;font-family:var(--f-display,sans-serif)}
.lg-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.lg-top b{font-family:var(--f-display,sans-serif);font-weight:400;font-size:20px}
.lg-top span{font-size:13px;color:var(--ink-soft,#8E7766);white-space:nowrap}
.lg-bar{height:14px;border-radius:7px;background:#F1E7D8;overflow:hidden}
.lg-bar i{display:block;height:100%;border-radius:7px;background:linear-gradient(90deg,#F6C445,#E9A23B)}
.lg-meta{grid-column:2;display:flex;justify-content:space-between;gap:8px;font-size:13px;color:var(--ink-soft,#8E7766)}
.lg-tag{display:inline-block;margin-left:6px;padding:0 7px;border-radius:99px;background:#C99317;color:#fff;font-size:12px;font-family:var(--f-body,sans-serif);vertical-align:3px}
.lg-win{color:var(--good,#3E9A62);font-weight:700}
.lg-h3{margin:16px 0 8px;font-family:var(--f-display,sans-serif);font-weight:400;font-size:18px}
.lg-list{list-style:none;margin:0 0 14px;padding:0}
.lg-list li{display:flex;justify-content:space-between;padding:6px 4px;border-bottom:1px dashed #E4D6C3;font-size:15px}`;
    document.head.appendChild(s);
  }
  function close() { const d = document.getElementById('lgBox'); if (d) d.remove(); }
  function box(html, dismiss) {
    close(); style();
    const d = document.createElement('div'); d.id = 'lgBox'; d.className = 'lg-ov';
    d.innerHTML = '<div class="lg-card" role="dialog" aria-modal="true">' + html + '</div>';
    if (dismiss) d.addEventListener('click', e => { if (e.target === d) close(); });
    document.body.appendChild(d); return d;
  }
  function sync() {
    if (!document.body) return;
    if (!btn) {
      style();
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'lg-btn'; btn.textContent = '🏆 대항전';
      btn.setAttribute('aria-label', '학급 대항전 보기');
      btn.onclick = e => { e.stopPropagation(); board(); };
      document.body.appendChild(btn);
      const nv = document.getElementById('nav');
      if (nv) new MutationObserver(sync).observe(nv, { attributes: true, attributeFilter: ['hidden'] });
    }
    const nv = document.getElementById('nav');
    btn.hidden = !(me && me.cls && nv && !nv.hidden);
    btn.style.bottom = 'calc(env(safe-area-inset-bottom,0px) + 86px)';
  }

  /* ---------- 우리 반 고르기 (한 번만) ---------- */
  function picker(sel) {
    const d = box(`<h2>우리 반을 골라요</h2>
      <p class="lg-sub">학급 대항전에서 내가 모은 별이 우리 반 별로 더해져요.<br>한 번 고르면 바꿀 수 없어요. 잘못 골랐으면 선생님께 말씀드려요.</p>
      <div class="lg-grid">${cfg.classes.map(c => `<button type="button" class="lg-cls${sel === c ? ' on' : ''}" data-c="${esc(c)}">${esc(c)}반</button>`).join('')}</div>
      <button type="button" class="lg-go" id="lgOk" ${sel ? '' : 'disabled'}>${sel ? esc(sel) + '반으로 정하기' : '반을 먼저 골라요'}</button>
      <p class="lg-msg" id="lgMsg"></p>`);
    d.querySelectorAll('[data-c]').forEach(b => b.onclick = () => picker(b.dataset.c));
    const ok = d.querySelector('#lgOk');
    if (sel) ok.onclick = async () => {
      if (!me) return close();
      ok.disabled = true;
      let r; try { r = await FB.call('setClass', sel); } catch (e) { r = { ok: false, msg: e && e.code === 'resource-exhausted' ? '오늘 서버 사용량이 다 찼어요. 선생님께 알려 주세요.' : '' }; }
      if (r && r.ok) { me.cls = sel; close(); sync(); note(sel + '반으로 대항전에 참가했어요! 🏆 버튼을 눌러 봐요'); }
      else { d.querySelector('#lgMsg').textContent = (r && r.msg) || '저장이 안 됐어요. 잠시 후 다시 해 보세요.'; ok.disabled = false; }
    };
  }

  /* ---------- 대항전 현황판 ---------- */
  async function board() {
    if (!me) return;
    const d = box('<h2>학급 대항전</h2><p class="lg-sub">불러오는 중…</p>', true);
    await loadCfg();
    const rows = [];
    /* 반별 카드 문서 몇 개만 읽어요 (90초 동안 재사용) */
    try { const m = await FB.board(); for (const u in m) { const c = m[u]; rows.push({ uid: u, cls: c.b === 'none' ? null : c.b, stars: c.s || 0, nick: c.n || '', pub: c.p }); } }
    catch (e) { if (document.body.contains(d)) { d.querySelector('.lg-card').innerHTML = '<h2>학급 대항전</h2><p class="lg-sub">불러오지 못했어요. 잠시 후 다시 해 보세요.</p><button type="button" class="lg-go" id="lgX">닫기</button>'; d.querySelector('#lgX').onclick = close; } return; }
    if (!document.body.contains(d) || !me) return;
    const goal = Math.max(1, Math.round(+cfg.goal) || DEFAULT.goal), byAvg = cfg.rank === 'avg';
    const C = cfg.classes.map(c => {
      const m = rows.filter(u => u.cls === c);
      const tot = m.reduce((a, u) => a + (u.stars || 0), 0);
      return { c, m, n: m.length, tot, avg: m.length ? tot / m.length : 0 };
    }).sort((a, b) => byAvg ? b.avg - a.avg || b.tot - a.tot : b.tot - a.tot || b.avg - a.avg);
    let rk = 0, prev = null;
    C.forEach((x, i) => { const v = byAvg ? x.avg : x.tot; if (v !== prev) { rk = i + 1; prev = v; } x.rk = rk; });
    const medal = r => ['🥇', '🥈', '🥉'][r - 1] || r;
    const mine = C.find(x => x.c === me.cls), my = rows.find(u => u.uid === me.uid) || {};
    const top = mine ? mine.m.filter(u => u.pub !== false && u.nick).sort((a, b) => (b.stars || 0) - (a.stars || 0)).slice(0, 5) : [];
    d.querySelector('.lg-card').innerHTML = `<h2>🏆 학급 대항전</h2>
      <p class="lg-sub">공동 목표: 반마다 <b>별 ${goal}개</b> 모으기<br>순위 기준: ${byAvg ? '한 사람당 평균 별' : '반 전체 별 합계'}</p>
      ${C.map(x => { const p = Math.min(100, Math.round(x.tot / goal * 100)); return `<div class="lg-row${x.c === me.cls ? ' me' : ''}">
        <div class="lg-rk">${medal(x.rk)}</div>
        <div><div class="lg-top"><b>${esc(x.c)}반${x.c === me.cls ? '<span class="lg-tag">우리 반</span>' : ''}</b><span>별 ${x.tot} / ${goal}</span></div>
        <div class="lg-bar" role="img" aria-label="목표 ${p}% 달성"><i style="width:${p}%"></i></div></div>
        <div class="lg-meta"><span>${x.n}명 참가 · 1인 평균 ${x.avg.toFixed(1)}개</span>${x.tot >= goal ? '<span class="lg-win">목표 달성! 🎉</span>' : `<span>${p}%</span>`}</div></div>`; }).join('')}
      ${mine ? `<h3 class="lg-h3">우리 반에서 별을 많이 모은 친구</h3>
        ${top.length ? `<ol class="lg-list">${top.map((u, i) => `<li><span>${i + 1}. ${esc(u.nick)}</span><span>별 ${u.stars || 0}개</span></li>`).join('')}</ol>` : '<p class="lg-sub">아직 별을 모은 친구가 없어요. 첫 번째 주인공이 되어 봐요!</p>'}
        <p class="lg-sub">내가 우리 반에 보탠 별: <b>${my.stars || 0}개</b>${mine.tot < goal ? ` · 목표까지 ${goal - mine.tot}개 남았어요` : ''}</p>` : ''}
      <button type="button" class="lg-go" id="lgX">닫기</button>`;
    d.querySelector('#lgX').onclick = close;
  }
})();
