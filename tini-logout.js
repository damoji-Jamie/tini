/* =====================================================================
   티니의 미적분 여행 — 눈에 잘 띄는 로그아웃 버튼
   - 로그인한 뒤 메뉴가 보이는 화면에서 오른쪽 아래(🏆 대항전 버튼 위)에 나타나요.
   - 누르면 한 번 더 물어보고, 기록을 저장한 뒤 로그인 화면으로 돌아가요.
   - 학교 컴퓨터처럼 여러 학생이 같은 기기를 쓸 때 꼭 눌러야 해요.
   ===================================================================== */
(function () {
  const FB = window.TINI_FB;
  if (!FB || !FB.ready) return;

  let on = false, btn = null;
  const call = FB.call.bind(FB);
  FB.call = async function (fn, ...args) {
    const r = await call(fn, ...args);
    if ((fn === 'login' || fn === 'signup' || fn === 'resume') && r && r.ok) { on = true; setTimeout(sync, 300); }
    return r;
  };
  const signOut = FB.signOut.bind(FB);
  FB.signOut = function () { on = false; sync(); return signOut(); };

  function sync() {
    if (!document.body) return;
    if (!btn) {
      const s = document.createElement('style');
      s.textContent = `
.lo-btn{position:fixed;right:10px;z-index:12;height:42px;padding:0 14px;border-radius:21px;background:var(--paper,#FFFCF5);border:2.5px solid var(--wood-edge,#B98E63);box-shadow:0 3px 0 var(--wood-edge,#B98E63);font-family:var(--f-display,sans-serif);font-size:16px;color:var(--ink,#5B4535);cursor:pointer;opacity:.95}
.lo-btn[hidden]{display:none}
.lo-ov{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:16px;background:rgba(91,69,53,.4)}
.lo-card{width:100%;max-width:340px;background:var(--paper,#FFFCF5);border:3px solid var(--wood-edge,#B98E63);border-radius:22px;box-shadow:0 5px 0 var(--wood-dark,#8C6445);padding:22px 18px;color:var(--ink,#5B4535);text-align:center;font-family:var(--f-body,sans-serif)}
.lo-card h2{margin:0 0 6px;font-family:var(--f-display,sans-serif);font-weight:400;font-size:22px}
.lo-card p{margin:0 0 16px;color:var(--ink-soft,#8E7766);font-size:15px;line-height:1.5}
.lo-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.lo-row button{height:48px;border-radius:14px;border:2.5px solid var(--wood-edge,#B98E63);background:#fff;color:inherit;font-family:var(--f-display,sans-serif);font-size:17px;cursor:pointer}
.lo-row .go{background:var(--wood-edge,#B98E63);border-color:var(--wood-dark,#8C6445);color:#fff}`;
      document.head.appendChild(s);
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'lo-btn'; btn.textContent = '🚪 로그아웃';
      btn.onclick = e => { e.stopPropagation(); ask(); };
      document.body.appendChild(btn);
      const nv = document.getElementById('nav');
      if (nv) new MutationObserver(sync).observe(nv, { attributes: true, attributeFilter: ['hidden'] });
    }
    const nv = document.getElementById('nav');
    btn.hidden = !(on && nv && !nv.hidden);
    btn.style.bottom = 'calc(env(safe-area-inset-bottom,0px) + 136px)';   /* 🏆 대항전 버튼 바로 위 */
  }

  function ask() {
    const d = document.createElement('div'); d.className = 'lo-ov';
    d.innerHTML = '<div class="lo-card" role="alertdialog" aria-label="로그아웃 확인"><h2>로그아웃할까요?</h2>'
      + '<p>지금까지 한 기록은 저장돼요.<br>다음에 아이디와 비밀번호로 다시 들어오면 돼요.</p>'
      + '<div class="lo-row"><button type="button" class="no">계속하기</button><button type="button" class="go">로그아웃</button></div></div>';
    d.addEventListener('click', e => { if (e.target === d) d.remove(); });
    d.querySelector('.no').onclick = () => d.remove();
    d.querySelector('.go').onclick = async () => {
      d.querySelector('.go').disabled = true; d.querySelector('.go').textContent = '저장하는 중…';
      try { if (typeof logout === 'function') await logout(); else { await FB.signOut(); location.reload(); } }
      catch (e) { location.reload(); }
      d.remove(); on = false; sync();
    };
    document.body.appendChild(d);
  }
})();
