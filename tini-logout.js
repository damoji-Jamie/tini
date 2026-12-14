/* =====================================================================
   티니의 미적분 여행 — 눈에 잘 띄는 로그아웃 버튼
   - 로그인한 뒤 메뉴가 보이는 화면에서 오른쪽 아래(🏆 대항전 버튼 위)에 나타나요.
   - 누르면 한 번 더 물어보고, 기록을 저장한 뒤 로그인 화면으로 돌아가요.
   - 학교 컴퓨터처럼 여러 학생이 같은 기기를 쓸 때 꼭 눌러야 해요.
   - 로그아웃 창 아래 '🔑 비밀번호 바꾸기'로 학생이 스스로 비밀번호를 바꿀 수 있어요.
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
.lo-row .go{background:var(--wood-edge,#B98E63);border-color:var(--wood-dark,#8C6445);color:#fff}
.lo-row button:disabled{opacity:.6;cursor:default}
.lo-link{margin-top:14px;border:0;background:none;color:var(--ink-soft,#8E7766);font:inherit;font-size:15px;text-decoration:underline;cursor:pointer;padding:6px}
.lo-fld{display:block;text-align:left;margin:0 0 10px;font-size:14px;color:var(--ink-soft,#8E7766)}
.lo-fld input{display:block;box-sizing:border-box;width:100%;height:46px;margin-top:4px;padding:0 12px;border:2.5px solid var(--wood-edge,#B98E63);border-radius:12px;background:#fff;color:var(--ink,#5B4535);font-size:16px}
.lo-msg{min-height:1.3em;margin:0 0 12px!important;color:var(--bad,#D25A4B)!important;font-size:14px!important}
.lo-msg.ok{color:var(--good,#3E9A62)!important}`;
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
      + '<div class="lo-row"><button type="button" class="no">계속하기</button><button type="button" class="go">로그아웃</button></div>'
      + '<button type="button" class="lo-link">🔑 비밀번호 바꾸기</button></div>';
    d.addEventListener('click', e => { if (e.target === d) d.remove(); });
    d.querySelector('.no').onclick = () => d.remove();
    d.querySelector('.lo-link').onclick = () => { d.remove(); pwForm(); };
    d.querySelector('.go').onclick = async () => {
      d.querySelector('.go').disabled = true; d.querySelector('.go').textContent = '저장하는 중…';
      try { if (typeof logout === 'function') await logout(); else { await FB.signOut(); location.reload(); } }
      catch (e) { location.reload(); }
      d.remove(); on = false; sync();
    };
    document.body.appendChild(d);
  }

  /* ---------- 비밀번호 바꾸기 ---------- */
  function pwForm() {
    const d = document.createElement('div'); d.className = 'lo-ov';
    d.innerHTML = '<form class="lo-card" role="dialog" aria-label="비밀번호 바꾸기"><h2>🔑 비밀번호 바꾸기</h2>'
      + '<label class="lo-fld">지금 비밀번호<input type="password" id="loOld" autocomplete="current-password" maxlength="30" required></label>'
      + '<label class="lo-fld">새 비밀번호 (6자 이상)<input type="password" id="loNew" autocomplete="new-password" minlength="6" maxlength="30" required></label>'
      + '<label class="lo-fld">새 비밀번호 한 번 더<input type="password" id="loNew2" autocomplete="new-password" maxlength="30" required></label>'
      + '<p class="lo-msg" id="loMsg" aria-live="polite"></p>'
      + '<div class="lo-row"><button type="button" class="no">닫기</button><button type="submit" class="go">바꾸기</button></div></form>';
    const $ = id => d.querySelector('#' + id), msg = (t, ok) => { $('loMsg').textContent = t; $('loMsg').classList.toggle('ok', !!ok); };
    d.addEventListener('click', e => { if (e.target === d) d.remove(); });
    d.querySelector('.no').onclick = () => d.remove();
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const o = $('loOld').value, n = $('loNew').value, n2 = $('loNew2').value, go = d.querySelector('.go');
      if (n.length < 6) return msg('새 비밀번호는 6자 이상으로 정해 주세요.');
      if (n !== n2) return msg('새 비밀번호 두 칸이 서로 달라요.');
      if (n === o) return msg('지금 비밀번호와 다른 비밀번호로 정해 주세요.');
      go.disabled = true; msg('바꾸는 중…', true);
      let r; try { r = await FB.call('changePassword', o, n); } catch (x) { r = { ok: false, msg: '연결이 잘 안 돼요. 잠시 후 다시 해 보세요.' }; }
      go.disabled = false;
      if (!r || !r.ok) return msg((r && r.msg) || '바꾸지 못했어요.');
      d.querySelector('form').innerHTML = '<h2>바꿨어요! 🎉</h2><p>다음에 로그인할 때 새 비밀번호를 써요.<br>잊지 않게 공책에 적어 두세요.</p>'
        + '<div class="lo-row" style="grid-template-columns:1fr"><button type="button" class="go">확인</button></div>';
      d.querySelector('.go').onclick = () => d.remove();
    };
    document.body.appendChild(d);
    setTimeout(() => $('loOld') && $('loOld').focus(), 50);
  }
})();
