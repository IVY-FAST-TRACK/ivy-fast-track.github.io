/* Trang làm bài của học viên. Dùng chung cho link, file tải về và nút "Làm thử" của giáo viên. */
'use strict';
const Bai = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), R = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'];
  const TF = { tf: ['TRUE', 'FALSE', 'NOT GIVEN'], yn: ['YES', 'NO', 'NOT GIVEN'] };
  const RULE = {
    tf: 'TRUE nếu câu khớp với bài, FALSE nếu trái với bài, NOT GIVEN nếu bài không nhắc đến.',
    yn: 'YES nếu câu khớp với ý kiến của tác giả, NO nếu trái với ý kiến đó, NOT GIVEN nếu không biết tác giả nghĩ gì.'
  };
  const keys = g => g.roman ? R : L;
  const norm = s => String(s ?? '').toLowerCase().replace(/[’‘]/g, "'").replace(/[-\s]+/g, ' ').replace(/[.,;:!?]+$/, '').replace(/(\d),(?=\d{3})/g, '$1').trim();
  /* "(the) storm / storms": phần trong ngoặc không bắt buộc, dấu / là các đáp án đều được */
  function accept(answer) {
    const split = /\s\/\s/.test(answer) ? answer.split(/\s\/\s/) : /\d\/\d/.test(answer) ? [answer] : answer.split('/');
    return split.flatMap(a => [a.replace(/[()]/g, ''), a.replace(/\([^)]*\)/g, '')]).map(norm).filter(Boolean);
  }
  const isRight = (g, q, v) => g.kind === 'gap' && !g.options.length ? accept(q.a).includes(norm(v)) : v === q.a;

  /* ---------- nén bài vào link ---------- */
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const pipe = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(S)).arrayBuffer());
  async function pack(ex) {
    const u = new TextEncoder().encode(JSON.stringify(ex));
    return typeof CompressionStream === 'undefined' ? '0' + b64(u) : '1' + b64(await pipe(u, new CompressionStream('deflate-raw')));
  }
  async function unpack(s) {
    let u = un64(s.slice(1)); if (s[0] === '1') u = await pipe(u, new DecompressionStream('deflate-raw'));
    return JSON.parse(new TextDecoder().decode(u));
  }

  /* link nghe, xem kèm bài: file âm thanh, YouTube, Google Drive thì mở ngay trong trang, link khác thì mở trang mới */
  function media(link) {
    let u; try { u = new URL(link); } catch { return ''; } if (u.protocol !== 'https:') return '';
    if (/\.(mp3|m4a|wav|ogg)$/i.test(u.pathname)) return `<audio class="ex-au" controls preload="none" src="${esc(u.href)}"></audio>`;
    const yt = /(^|\.)youtube\.com$/.test(u.hostname) ? u.searchParams.get('v') : u.hostname === 'youtu.be' ? u.pathname.slice(1) : '', dr = u.hostname === 'drive.google.com' && (u.pathname.match(/\/file\/d\/([\w-]+)/) || [])[1];
    const src = /^[\w-]{11}$/.test(yt || '') ? 'https://www.youtube-nocookie.com/embed/' + yt : dr ? `https://drive.google.com/file/d/${dr}/preview` : '';
    return `${src ? `<iframe class="ex-if" src="${src}" title="File kèm bài" allowfullscreen loading="lazy"></iframe>` : ''}<p style="margin:10px 0 0"><a href="${esc(u.href)}" target="_blank" rel="noopener">Mở file kèm bài</a></p>`;
  }
  function render(el, ex, opt = {}) {
    const ans = {}, Q = ex.parts.flatMap(p => p.groups.flatMap(g => g.questions.map(q => ({ g, q }))));
    const id = (pi, gi, qi) => `${pi}-${gi}-${qi}`; let part = 0, done = false, who = opt.who || '';
    const get = k => { const [p, g, q] = k.split('-').map(Number), G = ex.parts[p].groups[g]; return { g: G, q: G.questions[q] }; };
    const select = (k, g, wide) => `<select data-k="${k}" aria-label="Câu ${get(k).q.n}"><option value="">${wide ? 'Chọn đáp án' : '…'}</option>${g.options.map((o, i) => `<option value="${keys(g)[i]}">${keys(g)[i]}${o ? '. ' + esc(o) : ''}</option>`).join('')}</select>`;
    const verdict = (g, q, v) => !q.a ? '<p class="ex-a muted">Câu này giáo viên sẽ chữa.</p>' : isRight(g, q, v) ? '<p class="ex-a good">Đúng</p>' : `<p class="ex-a bad">Đáp án: ${esc(q.a)}</p>`;
    function group(p, g, pi, gi) {
      const ns = g.questions.map(q => q.n), head = `<h2>${ns.length > 1 ? `Câu ${ns[0]}–${ns.at(-1)}` : `Câu ${ns[0]}`}</h2>${g.instr ? `<p class="ins">${esc(g.instr)}</p>` : ''}${RULE[g.kind] ? `<p class="ins">${RULE[g.kind]}</p>` : ''}`;
      const texts = g.options.some(Boolean);
      const bank = texts && g.kind !== 'multi' ? `<ul class="ex-bank">${g.options.map((o, i) => `<li><b>${keys(g)[i]}</b>${esc(o)}</li>`).join('')}</ul>` : '';
      if (g.kind === 'gap') {
        const used = new Set();
        let h = esc(g.text).replace(/\{(\d+)\}/g, (s, n) => { const qi = ns.indexOf(+n); if (qi < 0 || used.has(qi)) return s; used.add(qi); const k = id(pi, gi, qi); return `<span class="g" data-w="${k}"><b>${n}</b>${g.options.length ? select(k, g) : `<input data-k="${k}" aria-label="Câu ${n}" autocomplete="off" autocapitalize="off" spellcheck="false">`}</span>`; });
        ns.forEach((n, qi) => { if (!used.has(qi)) { const k = id(pi, gi, qi); h += `\n<span class="g" data-w="${k}"><b>${n}</b><input data-k="${k}" aria-label="Câu ${n}" autocomplete="off"></span>`; } });
        return `<section class="ex-g">${head}${bank}<div class="ex-gap">${h}</div><div data-gapres="${pi}-${gi}"></div></section>`;
      }
      if (g.kind === 'viet') return `<section class="ex-g">${g.questions.map((q, qi) => `<p class="ex-de">${esc(q.q)}</p>${g.instr ? `<p class="ins">${esc(g.instr)}</p>` : ''}<textarea class="ex-viet" data-k="${id(pi, gi, qi)}" rows="12" maxlength="11000" aria-label="Bài làm" placeholder="Em làm bài ở đây"></textarea><p class="muted ex-dem"></p>`).join('')}</section>`;
      if (g.kind === 'multi') return `<section class="ex-g">${head}<div class="ex-mc" role="group">${g.options.map((o, i) => `<button type="button" class="ex-o" data-m="${pi}-${gi}" data-v="${L[i]}" aria-pressed="false"><b>${L[i]}</b>${esc(o)}</button>`).join('')}</div><div data-res="m${pi}-${gi}"></div></section>`;
      return `<section class="ex-g">${head}${bank}${g.questions.map((q, qi) => { const k = id(pi, gi, qi);
        const body = g.kind === 'match' ? `<span data-w="${k}">${select(k, g, true)}</span>`
          : g.kind === 'mcq' ? `<div class="ex-mc" role="group" aria-label="Câu ${q.n}">${q.options.map((o, i) => o ? `<button type="button" class="ex-o" data-k="${k}" data-v="${L[i]}" aria-pressed="false"><b>${L[i]}</b>${esc(o)}</button>` : '').join('')}</div>`
            : `<div class="ex-tf" role="group" aria-label="Câu ${q.n}">${TF[g.kind].map(v => `<button type="button" class="ex-o" data-k="${k}" data-v="${v}" aria-pressed="false">${v}</button>`).join('')}</div>`;
        return `<div class="ex-q"><p><b>${q.n}.</b> ${esc(q.q)}</p>${body}<div data-res="${k}"></div></div>`; }).join('')}</section>`;
    }
    const left = () => Q.length - Object.values(ans).filter(v => String(v).trim()).length;
    const viet = Q.length > 0 && Q.every(x => x.g.kind === 'viet');
    try { if (opt.luu) Object.assign(ans, JSON.parse(localStorage.getItem(opt.luu)) || {}); } catch { }
    const giu = () => { try { if (opt.luu && (viet || !done)) localStorage.setItem(opt.luu, JSON.stringify(ans)); } catch { } }; // giữ bài đang làm dở
    function draw() {
      const p = ex.parts[part];
      el.innerHTML = `<h1>${esc(ex.title || 'Bài tập')}</h1>${viet ? '' : `<p class="muted" style="margin:4px 0 0">${Q.length} câu</p>`}${media(ex.media)}
        <div class="ex-who" ${opt.nop ? 'hidden' : ''}><input id="exwho" maxlength="80" placeholder="Họ tên và lớp" aria-label="Họ tên và lớp" value="${esc(who)}"></div>
        ${ex.parts.length > 1 ? `<div class="ex-parts">${ex.parts.map((x, i) => `<button type="button" class="b" data-part="${i}" aria-pressed="${i === part}">Phần ${i + 1}</button>`).join('')}</div>` : ''}
        <div class="ex ${p.text ? '' : 'one'}">${p.text ? `<article class="ex-pass" tabindex="0" aria-label="Bài đọc">${p.title ? `<h2>${esc(p.title)}</h2>` : ''}${p.text.split(/\n{2,}/).map(t => { const m = t.match(/^([A-N]) {2,}([\s\S]*)$/); return `<p>${m ? `<b>${m[1]}</b>  ${esc(m[2])}` : esc(t)}</p>`; }).join('')}</article>` : ''}
        <div><div id="exscore" aria-live="polite"></div>${p.groups.map((g, gi) => group(p, g, part, gi)).join('')}
        <div class="row"><button type="button" class="b p" id="exgo"></button></div></div></div>`;
      wire(); if (done) mark(); status();
    }
    const status = () => { const n = left(), b = el.querySelector('#exgo'); giu(); b.textContent = done ? (viet ? 'Sửa và nộp lại' : 'Làm lại') : n && viet ? 'Nộp bài' : n ? `Nộp bài (còn ${n} câu trống)` : 'Nộp bài'; };
    function wire() {
      el.querySelector('#exwho').oninput = e => who = e.target.value;
      el.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { part = +b.dataset.part; draw(); });
      el.querySelectorAll('textarea[data-k]').forEach(i => { const c = i.nextElementSibling, dem = () => c.textContent = (i.value.trim() ? i.value.trim().split(/\s+/).length : 0) + ' từ'; i.value = ans[i.dataset.k] || ''; i.disabled = done; dem(); i.oninput = () => { ans[i.dataset.k] = i.value; dem(); status(); }; });
      el.querySelectorAll('input[data-k],select[data-k]').forEach(i => { i.value = ans[i.dataset.k] || ''; i.disabled = done; i.oninput = () => { ans[i.dataset.k] = i.value; status(); }; });
      const press = () => {
        el.querySelectorAll('button[data-k]').forEach(b => b.setAttribute('aria-pressed', ans[b.dataset.k] === b.dataset.v));
        el.querySelectorAll('button[data-m]').forEach(b => b.setAttribute('aria-pressed', get(b.dataset.m + '-0').g.questions.some((_, i) => ans[b.dataset.m + '-' + i] === b.dataset.v)));
      };
      el.querySelectorAll('button[data-k]').forEach(b => b.onclick = () => { ans[b.dataset.k] = b.dataset.v; press(); status(); });
      el.querySelectorAll('button[data-m]').forEach(b => b.onclick = () => {
        const m = b.dataset.m, n = get(m + '-0').g.questions.length; let v = []; for (let i = 0; i < n; i++) if (ans[m + '-' + i]) v.push(ans[m + '-' + i]);
        v = v.includes(b.dataset.v) ? v.filter(x => x !== b.dataset.v) : [...v, b.dataset.v].slice(-n);
        for (let i = 0; i < n; i++) ans[m + '-' + i] = v[i] || ''; press(); status();
      });
      press();
      let armed = false;
      el.querySelector('#exgo').onclick = e => {
        if (done) { done = false; if (!viet) for (const k in ans) delete ans[k]; part = 0; draw(); return; }
        if (left() && !armed) { armed = true; e.target.textContent = viet ? 'Em chưa viết gì, bấm lần nữa để nộp' : `Còn ${left()} câu trống, bấm lần nữa để nộp`; return; }
        done = true; draw();
        if (!viet) try { if (opt.luu) localStorage.removeItem(opt.luu); } catch { }
        if (opt.nop && viet) opt.nop(0, 'Chưa chấm | ' + results().map(r => r.v || '(trống)').join('\n\n'));
        else if (opt.nop) { const rs = results(), gr = rs.filter(r => r.graded); opt.nop(gr.length ? Math.round(gr.filter(r => r.ok).length / gr.length * 100) : 0, (gr.length ? '' : 'Chưa chấm | ') + rs.map(r => `${r.n}. ${r.v || '(trống)'}${r.graded ? r.ok ? ' ✓' : ' ✗' : ''}`).join(' | ')); }
        el.querySelector('#exscore').scrollIntoView({ block: 'center' });
      };
    }
    /* chọn nhiều đáp án: mỗi chữ cái đúng được 1 điểm, không tính thứ tự */
    function results() {
      const out = [];
      ex.parts.forEach((p, pi) => p.groups.forEach((g, gi) => {
        const right = g.kind === 'multi' ? g.questions.map(q => q.a).filter(Boolean) : null;
        g.questions.forEach((q, qi) => { const v = ans[id(pi, gi, qi)] || ''; out.push({ n: q.n, v, a: q.a, graded: right ? right.length === g.questions.length : !!q.a, ok: right ? right.includes(v) : !!q.a && isRight(g, q, v) }); });
      }));
      return out;
    }
    function mark() {
      const rs = results(), graded = rs.filter(r => r.graded), ok = graded.filter(r => r.ok).length;
      el.querySelectorAll('button[data-k],button[data-m]').forEach(b => {
        b.disabled = true; let good, mine = b.getAttribute('aria-pressed') === 'true';
        if (b.dataset.m) good = get(b.dataset.m + '-0').g.questions.some(q => q.a === b.dataset.v); else good = get(b.dataset.k).q.a === b.dataset.v;
        const known = b.dataset.m ? get(b.dataset.m + '-0').g.questions.every(q => q.a) : get(b.dataset.k).q.a;
        if (known && good) b.classList.add('ok'); else if (known && mine) b.classList.add('no');
      });
      el.querySelectorAll('[data-w]').forEach(s => { const { g, q } = get(s.dataset.w); if (q.a) s.classList.add(isRight(g, q, ans[s.dataset.w] || '') ? 'ok' : 'no'); });
      el.querySelectorAll('[data-res]').forEach(d => {
        const k = d.dataset.res;
        if (k[0] === 'm') { const g = get(k.slice(1) + '-0').g, a = g.questions.map(q => q.a); d.innerHTML = a.every(Boolean) ? `<p class="ex-a">Đáp án: ${esc([...a].sort().join(', '))}</p>` : '<p class="ex-a muted">Câu này giáo viên sẽ chữa.</p>'; }
        else { const { g, q } = get(k); d.innerHTML = verdict(g, q, ans[k] || ''); }
      });
      el.querySelectorAll('[data-gapres]').forEach(d => { const g = get(d.dataset.gapres + '-0').g; d.innerHTML = g.questions.map((q, i) => { const v = ans[d.dataset.gapres + '-' + i] || ''; return `<div class="row"><b>${q.n}.</b>${verdict(g, q, v)}</div>`; }).join(''); });
      const copy = `${ex.title || 'Bài tập'}\n${who.trim() || '(chưa ghi tên)'}\n${graded.length ? `Điểm: ${ok}/${graded.length}\n` : ''}${rs.map(r => `${r.n}. ${r.v || '(trống)'}${r.graded ? r.ok ? ' ✓' : ' ✗' : ''}`).join('\n')}`;
      const s = el.querySelector('#exscore');
      s.innerHTML = `<div class="ex-score">${graded.length ? `<div class="big">${ok}/${graded.length}</div>` : '<h2>Đã nộp bài</h2>'}<p>${viet ? 'Giáo viên sẽ đọc và chữa bài. ' : graded.length < rs.length ? `${rs.length - graded.length} câu chưa có đáp án, giáo viên sẽ chữa. ` : ''}${opt.thu ? 'Đây là bản làm thử, điểm không được lưu.' : opt.nop ? 'Kết quả tự gửi cho giáo viên.' : 'Sao chép kết quả rồi gửi cho giáo viên.'}</p><button type="button" class="b p">Sao chép kết quả</button></div>`;
      s.querySelector('button').onclick = async e => { const b = e.target; try { await navigator.clipboard.writeText(copy); b.textContent = 'Đã sao chép'; } catch { b.insertAdjacentHTML('afterend', `<textarea readonly rows="8" style="width:100%;margin-top:10px">${esc(copy)}</textarea>`); b.remove(); } };
    }
    draw();
  }
  /* bài giáo viên giao: lấy từ kho của lớp, phải đăng nhập, điểm tự gửi về */
  async function tuKho(el, id) {
    const t = Lop.toi(); if (!t) return Lop.dangNhap(el, () => tuKho(el, id));
    const ve = document.querySelector('.brand'); if (ve && self === top && !document.querySelector('.veds')) ve.insertAdjacentHTML('afterend', `<a class="veds" href="${t.vai === 'gv' ? 'giao-vien.html' : './'}">${t.vai === 'gv' ? '← Trang giáo viên' : '← Bài được giao'}</a>`);
    try {
      const { goi } = await Lop.goi('bai', { id }), ex = await unpack(goi); document.title = ex.title || 'Bài tập';
      render(el, ex, { who: `${t.ten} ${t.lop}`.trim(), thu: t.vai === 'gv', luu: `ftivy.lam.${t.ma}.${id}`, nop: (diem, chitiet) => Lop.nop('b:' + id, diem, chitiet) });
    } catch (e) { if (e.phien) return Lop.dangNhap(el, () => tuKho(el, id), { loi: e.message }); el.innerHTML = `<h1>Không mở được bài</h1><p>${esc(e.message)}</p>`; }
  }
  async function boot() {
    const el = document.querySelector('#bai');
    const giao = location.hash.match(/^#b=([\w-]+)$/);
    if (giao && typeof Lop !== 'undefined' && Lop.bat) return tuKho(el, giao[1]);
    try {
      const thu = location.hash.match(/^#x=([\w-]+)$/); // giáo viên xem thử bài chưa lưu
      if (thu) return render(el, await unpack(thu[1]), { thu: true, nop() { } });
      const inline = document.querySelector('#bai-data');
      const h = inline ? inline.textContent.trim() : location.hash.replace(/^#d=/, '').trim();
      if (!h) { el.innerHTML = '<h1>Link chưa có bài tập</h1><p>Em mở lại đúng link giáo viên gửi nhé.</p>'; return; }
      const ex = await unpack(h); document.title = ex.title || 'Bài tập'; render(el, ex);
    } catch { el.innerHTML = '<h1>Không mở được bài</h1><p>Link có thể bị cắt mất một đoạn khi gửi. Em nhờ giáo viên gửi lại link hoặc file bài tập nhé.</p>'; }
  }
  return { render, pack, unpack, boot, esc, accept };
})();
if (document.querySelector('#bai')) { Bai.boot(); addEventListener('hashchange', Bai.boot); }
