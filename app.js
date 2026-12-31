/* FAST TRACK IVY. Nội dung nằm trong thư mục data/, sửa ở đó là web tự cập nhật. */
'use strict';
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DAY = 864e5, STEPS = [0, 1, 3, 7, 14, 30], KNOWN = 3;
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
let LESSONS = [], WEEKS = [], READINGS = [], IPA = {}, timer = null;

/* ---------- đọc dữ liệu ---------- */
function parse(txt) {
  const out = [];
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const f = line.replace(/^@/, '').split('|').map(x => x.trim());
    if (line[0] === '@') out.push({ id: f[0], title: f[1], skill: f[2], topics: (f[3] || '').split(','), phase: f[4] === '-' ? '' : f[4], types: f[5] === '-' ? '' : f[5], link: /^https:\/\//.test(f[6] || '') ? f[6] : '', words: [] });
    else if (out.length && f[0] && f[2]) out.at(-1).words.push({ en: f[0], pos: f[1], vi: f[2], ex: f[3] || '' });
  }
  for (const l of out) l.words.forEach(w => w.key = l.id + '|' + w.en.toLowerCase());
  return out;
}
function ipaOf(en) {
  const t = en.toLowerCase();
  if (IPA[t]) return '/' + IPA[t] + '/';
  const p = t.split(/[\s-]+/).map(x => IPA[x]);
  return p.every(Boolean) ? '/' + p.join(' ') + '/' : '';
}

/* ---------- tiến độ ---------- */
const store = { get(k) { try { return JSON.parse(localStorage.getItem('ftivy.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('ftivy.' + k, JSON.stringify(v)); } catch { } } };
let user = store.get('user');
const uid = () => user?.ma ? 'tk.' + user.ma : user ? (user.name + '_' + user.cls).toLowerCase() : 'khach';
const fresh = () => ({ xp: 0, streak: 0, last: 0, w: {}, a: {} });
let S = store.get('p.' + uid()) || fresh();
function save() { store.set('p.' + uid(), S); head(); }
function award(n) {
  const t = today();
  if (S.last !== t) { S.streak = Math.round((t - S.last) / DAY) === 1 ? S.streak + 1 : 1; S.last = t; }
  const before = level(); S.xp += n;
  if (level() > before) toast('🎉 Lên Level ' + level() + '!');
}
const level = () => Math.floor(Math.sqrt(S.xp / 100)) + 1;
function mark(w, ok) {
  const s = S.w[w.key] || { b: 0, d: 0 };
  if (!ok) { s.b = 0; s.d = today(); }
  else if (s.b === 0 || s.d <= today()) { s.b = Math.min(s.b + 1, STEPS.length - 1); s.d = today() + STEPS[s.b] * DAY; }
  S.w[w.key] = s;
  if (ok) award(10);
  save();
}
const best = (id, k, v) => { const a = S.a[id] ||= {}; a[k] = Math.max(a[k] || 0, v); save(); if (Lop.bat) LopHS.diem(id); };
const PARTS = ['learn', 'game', 'practice'];
const pct = l => l.words.length ? Math.round(PARTS.reduce((s, k) => s + ((S.a[l.id] || {})[k] || 0), 0) / PARTS.length) : 0;
const avg = ls => { ls = ls.filter(l => l.words.length); return ls.length ? Math.round(ls.reduce((s, l) => s + pct(l), 0) / ls.length) : 0; };
const allWords = () => LESSONS.flatMap(l => l.words);
const dueWords = () => allWords().filter(w => S.w[w.key] && S.w[w.key].d <= today());
function head() {
  const lv = level(), a = (lv - 1) ** 2 * 100, b = lv ** 2 * 100;
  $('#lv').textContent = lv; $('#lvbar').style.width = (S.xp - a) / (b - a) * 100 + '%';
  const gap = Math.round((today() - S.last) / DAY);
  $('#streak').textContent = gap <= 1 ? S.streak : 0;
  $('#xp').textContent = S.xp;
  $('#known').textContent = Object.values(S.w).filter(x => x.b >= KNOWN).length;
  $('#total').textContent = allWords().length;
  $('#due').textContent = dueWords().length || '';
  $('#bUser').textContent = '👤 ' + (user ? user.name : 'Vào học');
}

/* ---------- âm thanh ---------- */
function say(t) {
  if (!window.speechSynthesis) return toast('Trình duyệt này chưa hỗ trợ đọc từ');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t); u.lang = 'en-GB'; u.rate = .9;
  const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === 'en-GB'); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

/* ---------- trang ---------- */
const lessonsOf = w => LESSONS.filter(l => l.topics.some(t => w.topics.includes(t)));
function home() {
  const next = WEEKS.find(w => lessonsOf(w).some(l => l.words.length) && avg(lessonsOf(w)) < 100);
  const so = { listening: baiKN('listening').length + ' bài', reading: baiKN('reading').length + ' bài', writing: 'Task 1 và Task 2', speaking: 'Chủ đề theo tuần' };
  app.innerHTML = `<div class="intro"><div><h1>Luyện 4 kĩ năng IELTS</h1></div></div>${Lop.oKN(k => `a href="#s-${k}"`, k => so[k])}
    <div class="intro"><div><h2>Lộ trình ${WEEKS.length} tuần</h2>
    <p>Chọn tuần em đang học để xem nội dung trên lớp và luyện từ vựng của các bài Cambridge Reading, Listening cùng chủ đề.</p></div></div>
    <div class="weeks">${WEEKS.map(w => { const ls = lessonsOf(w), n = ls.reduce((s, l) => s + l.words.length, 0), p = avg(ls);
      return `<a class="week ${w === next ? 'next' : ''}" href="#w-${w.n}"><span class="em">${w.icon}</span><span class="w">Tuần ${w.n}${w === next ? ' · học tiếp' : ''}</span><h3>${esc(w.title)}</h3><span class="c">${n ? `${ls.length} bài · ${n} từ` : 'Nội dung trên lớp'}</span>${n ? `<div class="bar" role="img" aria-label="Hoàn thành ${p}%"><i style="width:${p}%"></i></div>` : ''}</a>`; }).join('')}</div>`;
}
/* ---------- trang của một kĩ năng ---------- */
function baiKN(k) {
  const wk = l => WEEKS.find(w => lessonsOf(w).includes(l))?.n || 0, ds = [];
  if (k === 'reading') READINGS.forEach(r => ds.push({ w: r.week, href: '#r-' + r.id, nhan: 'Bài đọc', ten: r.title, phu: `${r.type} · ${r.questions.length} câu`, p: (S.a['doc-' + r.id] || {}).practice || 0 }));
  if (k === 'reading' || k === 'listening') LESSONS.filter(l => l.skill === (k === 'reading' ? 'R' : 'L') && l.words.length).forEach(l => ds.push({ w: wk(l), href: `#l-learn-${wk(l) || 1}-${l.id}`, nhan: 'Từ vựng', ten: l.title, phu: `${l.id} · ${l.words.length} từ`, p: pct(l) }));
  return ds;
}
function skillPage(k) {
  if (!Lop.KN[k]) return home();
  const [icon, name] = Lop.KN[k], ds = baiKN(k), gv = Lop.bat && Lop.toi()?.vai === 'gv';
  const tuan = w => {
    if (k === 'speaking') return w.speaking ? `<p class="nd">${esc(w.speaking)}</p>` : '';
    if (k === 'writing') return [w.task1 && `<p class="nd"><b>Task 1:</b> ${esc(w.task1)}</p>`, writingList(w), w.task2 && `<p class="nd"><b>Task 2:</b> ${esc(w.task2)}</p>`, w.questions.length && `<ol class="qs">${w.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ol>`].filter(Boolean).join('');
    const a = ds.filter(x => x.w === w.n);
    return a.length ? `<div class="list">${a.map(x => `<a class="les" href="${x.href}"><span class="ph">${x.nhan}</span><span><b>${esc(x.ten)}</b><small>${esc(x.phu)}</small></span><span class="pct">${x.p}%</span></a>`).join('')}</div>` : '';
  };
  app.innerHTML = `<a class="back" href="#home">← Trang chính</a><div class="whead"><span class="em">${icon}</span><div><h1>${name}</h1></div>${gv ? `<div class="row gvk"><a class="b p" href="giao-vien.html#them-${k}">Thêm bài ${name}</a><a class="b" href="giao-vien.html#kn-${k}">Giao bài có sẵn</a></div>` : ''}</div>
    ${WEEKS.map(w => { const h = tuan(w); return h ? `<div class="sec"><h2>Tuần ${w.n}: ${esc(w.title)}</h2></div>${h}` : ''; }).join('')}`;
}
function weekPage(w) {
  if (!w) return home();
  const ls = lessonsOf(w), rank = { Pre: 0, While: 1, Post: 2, '': 3 };
  const rs = READINGS.filter(r => r.week === w.n);
  const plan = [['Reading', w.reading], ['Listening', w.listening], ['Speaking', w.speaking], ['Writing Task 1', w.task1], ['Writing Task 2', w.task2]].filter(x => x[1]);
  const block = (k, name) => { const a = ls.filter(l => l.skill === k).sort((x, y) => rank[x.phase] - rank[y.phase]); return a.length ? `<div class="sec"><h2>${name}</h2><span class="muted">${a.length} bài</span></div><div class="list">${a.map(row).join('')}</div>` : ''; };
  const row = l => { const inner = `<span class="ph ${l.phase}">${l.phase || 'Bài'}</span><span><b>${esc(l.title)}</b><small>${esc(l.id)}${l.types ? ' · ' + esc(l.types) : ''}</small></span>`;
    if (l.words.length) return `<a class="les" href="#l-learn-${w.n}-${l.id}">${inner}<span class="pct">${pct(l)}%</span></a>`;
    return `<div class="les">${inner}<span class="pend">Từ vựng sắp có</span></div>`; };
  app.innerHTML = `<a class="back" href="#home">← Trang chính</a>
    <div class="whead"><span class="em">${w.icon}</span><div><h1>Tuần ${w.n}: ${esc(w.title)}</h1>${ls.length ? `<p>Đã hoàn thành ${avg(ls)}% phần từ vựng</p>` : ''}</div></div>
    <h2 style="margin-bottom:12px">Nội dung trên lớp</h2>
    <dl class="plan">${plan.map(p => `<div><dt>${p[0]}</dt><dd>${esc(p[1])}</dd></div>`).join('')}</dl>
    ${rs.length ? `<div class="sec"><h2>📝 Bài tập Reading</h2></div><div class="list">${rs.map(r => `<a class="les" href="#r-${r.id}"><span class="ph While">Bài đọc</span><span><b>${esc(r.title)}</b><small>${esc(r.type)} · ${r.questions.length} câu</small></span><span class="pct">${(S.a['doc-' + r.id] || {}).practice || 0}%</span></a>`).join('')}</div>` : ''}
    ${block('R', '📖 Từ vựng Reading') + block('L', '🎧 Từ vựng Listening') || '<p class="empty">Tuần này chưa có bài Cambridge nào trong danh sách. Em ôn lại từ của các tuần trước nhé.</p>'}
    ${writingSection(w)}
    ${w.questions.length ? `<div class="sec"><h2>✍️ Đề Writing Task 2</h2></div><ol class="qs">${w.questions.map(q => `<li>${esc(q)}</li>`).join('')}</ol>` : ''}`;
}
const TABS = [['learn', '01 Learn'], ['game', '02 Game'], ['practice', '03 Practice'], ['review', '04 Review']];
function lessonPage(l, tab, wk) {
  if (!l || !l.words.length) return home();
  const w = WEEKS.find(x => x.n == wk) || WEEKS.find(x => lessonsOf(x).includes(l));
  app.innerHTML = `<a class="back" href="#w-${w.n}">← Tuần ${w.n}: ${esc(w.title)}</a>
    <div class="whead"><span class="em">${l.skill === 'R' ? '📖' : '🎧'}</span><div><h1>${esc(l.title)}</h1><p>${esc(l.id)} · ${l.words.length} từ</p></div></div>
    <nav class="tabs" aria-label="Các phần của bài">${TABS.map(([k, n]) => `<a href="#l-${k}-${w.n}-${l.id}" ${k === tab ? 'class="on" aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div id="box"></div>`;
  ({ learn, game: gameMenu, practice: pracMenu, review: wordTable }[tab] || learn)(l);
}
const box = h => { $('#box').innerHTML = h; };
const prog = (i, n, right = '') => `<div class="srow"><span>${i}/${n}</span><span id="right">${right}</span></div><div class="bar"><i style="width:${i / n * 100}%"></i></div>`;

/* 01 Learn: thẻ từ */
function learn(l) {
  const seen = w => S.w[w.key];
  let q = l.words.filter(w => !seen(w)); if (!q.length) q = [...l.words];
  let i = 0, flipped = false;
  const upd = () => best(l.id, 'learn', Math.round(l.words.filter(seen).length / l.words.length * 100));
  const show = () => {
    if (i >= q.length) { upd(); const left = l.words.filter(w => !seen(w)).length;
      box(`<div class="stage done"><div class="big">🎉</div><h2>Em đã xem hết thẻ từ của bài này</h2><p class="muted">Từ nào bấm “Chưa thuộc” sẽ nằm trong mục Ôn tập hôm nay.</p><div class="row"><button class="b" id="again">Học lại</button><a class="b p" href="${tabUrl(l, 'game')}">Sang phần Game</a></div></div>`);
      $('#again').onclick = () => { q = [...l.words]; i = 0; show(); }; return; }
    const w = q[i]; flipped = false;
    box(`<div class="stage">${prog(i, q.length, 'Bấm vào thẻ để lật')}<button class="flip" id="flip" aria-live="polite"><span class="term">${esc(w.en)}</span><span class="ipa">${ipaOf(w.en)}</span>${w.pos ? `<span class="pos">(${esc(w.pos)})</span>` : ''}</button>
      <div class="row"><button class="b" id="spk">🔊 Nghe</button><button class="b" id="no">Chưa thuộc</button><button class="b p" id="yes">Đã thuộc</button></div></div>`);
    $('#flip').onclick = e => { flipped = !flipped; e.currentTarget.innerHTML = flipped ? `<span class="vi">${esc(w.vi)}</span>${w.ex ? `<span class="ex">${esc(w.ex)}</span>` : ''}<span class="pos">${esc(w.en)}</span>` : `<span class="term">${esc(w.en)}</span><span class="ipa">${ipaOf(w.en)}</span>${w.pos ? `<span class="pos">(${esc(w.pos)})</span>` : ''}`; };
    $('#spk').onclick = () => say(w.en);
    $('#yes').onclick = () => { mark(w, true); i++; upd(); show(); };
    $('#no').onclick = () => { mark(w, false); i++; upd(); show(); };
  };
  show();
}
const tabUrl = (l, t) => `#l-${t}-${location.hash.split('-')[2] || 1}-${l.id}`;

/* ---------- câu hỏi trắc nghiệm dùng chung ---------- */
function options(w, pool, field) {
  const seen = new Set([w[field].toLowerCase()]), out = [];
  for (const x of shuffle(pool)) { const v = x[field].toLowerCase(); if (seen.has(v) || x.vi === w.vi || x.en.toLowerCase() === w.en.toLowerCase()) continue; seen.add(v); out.push(x); if (out.length === 3) break; }
  return shuffle([w, ...out]);
}
function finish(l, kind, right, n, again, label) {
  const p = Math.round(right / n * 100);
  if (l) best(l.id, kind, p);
  box(`<div class="stage done"><div class="big">${right}/${n}</div><h2>${p >= 80 ? 'Rất tốt!' : p >= 50 ? 'Khá ổn, thêm một lượt nữa nhé' : 'Em xem lại thẻ từ rồi thử lại nhé'}</h2><p class="muted">${esc(label)}</p><div class="row"><button class="b p" id="again">Làm lại</button><a class="b" href="${l ? tabUrl(l, kind) : '#home'}" id="menu">${l ? 'Chọn bài khác' : 'Về trang chủ'}</a></div></div>`);
  $('#again').onclick = again;
  if (l) $('#menu').onclick = e => { e.preventDefault(); (kind === 'game' ? gameMenu : pracMenu)(l); };
}
const gapped = w => { const i = w.ex.toLowerCase().indexOf(w.en.toLowerCase()); return i < 0 || w.ex.length < w.en.length + 12 || !/[.!?]$/.test(w.ex) ? '' : w.ex.slice(0, i) + '_____' + w.ex.slice(i + w.en.length); };
const norm = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[-\s]+/g, ' ').trim();
/* kind: mean | listen | type | gap | mix */
function quiz(l, words, kind, label, pool, done) {
  let i = 0, right = 0;
  const ask = () => {
    if (i >= words.length) return done(right, words.length);
    const w = words[i];
    let k = kind === 'mix' ? ['mean', 'listen', 'type'][i % 3] : kind;
    if (k === 'type') {
      box(`<div class="stage">${prog(i, words.length, right + ' đúng')}<div class="ask"><p>Gõ từ tiếng Anh có nghĩa là</p><div class="vi">${esc(w.vi)}</div><p id="hint" style="margin-top:8px">Gợi ý: ${esc(w.en.split(' ').map(t => t[0] + '·'.repeat(Math.max(t.length - 1, 0))).join('  '))}</p></div>
        <form id="f"><input class="type" id="in" aria-label="Từ tiếng Anh" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="row"><button type="button" class="b" id="spk">🔊 Nghe</button><button class="b p">Kiểm tra</button></div></form><p class="fb" id="fb" aria-live="polite"></p></div>`);
      $('#in').focus({ preventScroll: true }); $('#spk').onclick = () => say(w.en);
      let answered = false;
      $('#f').onsubmit = e => { e.preventDefault();
        if (answered) { i++; return ask(); }
        const v = norm($('#in').value); if (!v) return;
        const ok = v === norm(w.en) || pool.some(x => x.vi === w.vi && norm(x.en) === v);
        answered = true; result(w, ok); $('#in').readOnly = true; $('#f .p').textContent = 'Tiếp tục'; };
      return;
    }
    const field = k === 'mean' ? 'vi' : 'en', os = options(w, pool, field);
    const q = k === 'mean' ? `<p>Từ này nghĩa là gì?</p><div class="term">${esc(w.en)}</div><div class="ipa">${ipaOf(w.en)}</div>`
      : k === 'listen' ? `<p>Nghe và chọn từ đúng</p><button class="say" id="spk" aria-label="Nghe lại">🔊</button>`
      : `<p>Chọn từ điền vào chỗ trống</p><div class="ex" style="font-size:19px;margin:auto">${esc(gapped(w))}</div>`;
    box(`<div class="stage">${prog(i, words.length, right + ' đúng')}<div class="ask">${q}</div><div class="opts">${os.map((o, j) => `<button class="opt" data-j="${j}">${esc(o[field])}</button>`).join('')}</div><p class="fb" id="fb" aria-live="polite"></p><div class="row" id="nx"></div></div>`);
    if (k === 'listen') { $('#spk').onclick = () => say(w.en); say(w.en); }
    document.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      const ok = os[b.dataset.j] === w;
      document.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (os[x.dataset.j] === w) x.classList.add('ok'); });
      if (!ok) b.classList.add('no'); else if (k === 'mean') say(w.en);
      result(w, ok);
      $('#nx').innerHTML = '<button class="b p" id="go">Tiếp tục</button>'; $('#go').onclick = () => { i++; ask(); }; $('#go').focus({ preventScroll: true });
    });
  };
  const result = (w, ok) => { if (ok) right++; mark(w, ok); $('#right').textContent = right + ' đúng'; const f = $('#fb'); f.className = 'fb ' + (ok ? 'ok' : 'no'); f.textContent = (ok ? 'Đúng rồi! ' : 'Chưa đúng. ') + w.en + ' = ' + w.vi; };
  ask();
}

/* 02 Game */
function gameMenu(l) {
  stop();
  box(`<div class="modes"><button class="mode" id="g1"><span>🧩</span><b>Nối cặp</b><small>Nối từ tiếng Anh với nghĩa, sai càng ít điểm càng cao.</small><em>Bắt đầu</em></button>
    <button class="mode" id="g2"><span>⚡</span><b>Đua 60 giây</b><small>Chọn nghĩa thật nhanh trước khi hết giờ.</small><em>Bắt đầu</em></button></div>`);
  $('#g1').onclick = () => match(l); $('#g2').onclick = () => race(l);
}
function match(l) {
  const uniq = [], a = new Set(), b = new Set();
  for (const w of shuffle(l.words)) if (!a.has(w.en.toLowerCase()) && !b.has(w.vi)) { a.add(w.en.toLowerCase()); b.add(w.vi); uniq.push(w); }
  const ws = uniq.slice(0, 12), n = ws.length; let r = 0, wrong = 0;
  const round = () => {
    const set = ws.slice(r, r + 6);
    if (!set.length) return finish(l, 'game', Math.max(0, n - wrong), n, () => match(l), wrong ? `Em nối sai ${wrong} lần.` : 'Không sai lần nào!');
    let left = set.length, sel = null; const L = shuffle(set), R = shuffle(set);
    box(`<div class="stage">${prog(r, n, 'Sai: ' + wrong)}<div class="opts">${L.map((w, i) => `<button class="opt" data-s="L" data-i="${i}">${esc(w.en)}</button><button class="opt" data-s="R" data-i="${i}">${esc(R[i].vi)}</button>`).join('')}</div></div>`);
    document.querySelectorAll('.opt').forEach(btn => btn.onclick = () => {
      if (btn.classList.contains('gone')) return;
      if (!sel || sel.dataset.s === btn.dataset.s) { sel?.classList.remove('sel'); sel = btn; btn.classList.add('sel'); if (btn.dataset.s === 'L') say(L[btn.dataset.i].en); return; }
      const x = sel.dataset.s === 'L' ? sel : btn, y = x === sel ? btn : sel, w = L[x.dataset.i], ok = R[y.dataset.i] === w;
      sel.classList.remove('sel'); sel = null; mark(w, ok);
      if (ok) { [x, y].forEach(e => { e.classList.add('gone'); e.disabled = true; }); if (!--left) { r += 6; round(); } }
      else { wrong++; $('#right').textContent = 'Sai: ' + wrong; [x, y].forEach(e => { e.classList.add('no'); setTimeout(() => e.classList.remove('no'), 450); }); }
    });
  };
  round();
}
function race(l) {
  let t = 60, right = 0, n = 0, q = shuffle(l.words), over = false;
  const ask = () => {
    if (over) return; if (!q.length) q = shuffle(l.words);
    const w = q.pop(), os = options(w, l.words, 'vi');
    box(`<div class="stage"><div class="srow"><span id="t">⏱ ${t} giây</span><span>${right} đúng</span></div><div class="bar"><i id="tb" style="width:${t / 60 * 100}%"></i></div><div class="ask"><div class="term">${esc(w.en)}</div></div><div class="opts">${os.map((o, j) => `<button class="opt" data-j="${j}">${esc(o.vi)}</button>`).join('')}</div></div>`);
    document.querySelectorAll('.opt').forEach(b => b.onclick = () => { const ok = os[b.dataset.j] === w; n++; if (ok) right++; mark(w, ok); document.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (os[x.dataset.j] === w) x.classList.add('ok'); }); if (!ok) b.classList.add('no'); setTimeout(ask, ok ? 250 : 900); });
  };
  stop(); timer = setInterval(() => { t--; if (t <= 0) { over = true; stop(); return finish(l, 'game', right, Math.max(n, 10), () => race(l), `Em trả lời ${n} câu trong 60 giây.`); } const e = $('#t'); if (e) { e.textContent = `⏱ ${t} giây`; $('#tb').style.width = t / 60 * 100 + '%'; } }, 1000);
  ask();
}
function stop() { clearInterval(timer); timer = null; }

/* 03 Practice */
function pracMenu(l) {
  const gaps = l.words.filter(gapped);
  const M = [['mean', '🎯', 'Chọn nghĩa', 'Đọc từ, chọn nghĩa tiếng Việt.'], ['listen', '🎧', 'Nghe chọn từ', 'Nghe phát âm, chọn đúng từ.'], ['type', '⌨️', 'Gõ từ', 'Nhìn nghĩa, tự viết từ tiếng Anh.']];
  if (gaps.length >= 4) M.push(['gap', '📝', 'Điền câu', 'Điền từ còn thiếu vào câu.']);
  box(`<div class="modes">${M.map(m => `<button class="mode" data-k="${m[0]}"><span>${m[1]}</span><b>${m[2]}</b><small>${m[3]}</small><em>10 câu</em></button>`).join('')}</div>`);
  document.querySelectorAll('.mode').forEach(b => b.onclick = () => { const m = M.find(x => x[0] === b.dataset.k); const go = () => quiz(l, shuffle(m[0] === 'gap' ? gaps : l.words).slice(0, 10), m[0], m[2], l.words, (r, n) => finish(l, 'practice', r, n, go, m[2])); go(); });
}

/* 04 Review: danh sách từ của bài */
function wordTable(l) {
  const st = w => { const s = S.w[w.key]; return !s ? 'Chưa học' : s.b >= KNOWN ? '⭐ Đã thuộc' : s.d <= today() ? 'Cần ôn' : 'Đang học'; };
  const due = l.words.filter(w => S.w[w.key] && S.w[w.key].d <= today());
  box(`<div class="srow" style="flex-wrap:wrap"><span>Từ trả lời đúng sẽ hẹn ôn lại sau 1, 3, 7, 14 rồi 30 ngày.</span>${due.length ? `<button class="b p" id="rv">Ôn ${due.length} từ</button>` : ''}</div>
    <div class="tbl"><table class="words">${l.words.map((w, i) => `<tr><td><button class="mini" data-i="${i}" aria-label="Nghe ${esc(w.en)}">🔊</button></td><td><b>${esc(w.en)}</b> <span class="ipa">${ipaOf(w.en)}</span><br>${esc(w.vi)}</td><td>${st(w)}</td></tr>`).join('')}</table></div>`);
  document.querySelectorAll('.mini').forEach(b => b.onclick = () => say(l.words[b.dataset.i].en));
  if (due.length) $('#rv').onclick = () => quiz(l, shuffle(due).slice(0, 20), 'mix', '', l.words, () => wordTable(l));
}
function reviewPage() {
  const due = dueWords();
  app.innerHTML = `<a class="back" href="#home">← Trang chính</a><div class="whead"><span class="em">📅</span><div><h1>Ôn tập hôm nay</h1><p>${due.length ? `Có ${due.length} từ đến hạn ôn` : 'Từ em đã học sẽ quay lại đây đúng ngày cần ôn'}</p></div></div><div id="box"></div>`;
  if (!due.length) return box('<p class="empty">Hôm nay em không còn từ nào cần ôn. Chọn một tuần để học từ mới nhé.</p>');
  const go = () => { const d = dueWords(); if (!d.length) return reviewPage(); quiz(null, shuffle(d).slice(0, 20), 'mix', '', allWords(), (r, n) => finish(null, '', r, n, go, 'Từ làm sai vẫn nằm trong danh sách ôn hôm nay.')); };
  box(`<div class="stage done"><p>Mỗi lượt tối đa 20 từ, gồm chọn nghĩa, nghe và gõ từ.</p><div class="row"><button class="b p" id="go">Bắt đầu ôn</button></div></div>`); $('#go').onclick = go;
}

/* ---------- bài đọc True / False / Not Given ---------- */
function readingPage(r) {
  if (!r) return home();
  const gl = Object.keys(r.gloss).sort((a, b) => b.length - a.length);
  const re = gl.length && new RegExp('\\b(' + gl.join('|') + ')\\b', 'g');
  const sent = t => re ? esc(t).replace(re, m => `<button type="button" class="gl" data-g="${esc(m)}">${m}</button>`) : esc(t);
  const ans = {}, KEYS = ['TRUE', 'FALSE', 'NOT GIVEN'];
  app.innerHTML = `<a class="back" href="#w-${r.week}">← Tuần ${r.week}</a>
    <div class="whead"><span class="em">📝</span><div><h1>${esc(r.title)}</h1><p>${esc(r.type)} · ${r.questions.length} câu. Bấm vào từ gạch chân để xem nghĩa.</p></div></div>
    <div class="read"><article class="pass" tabindex="0" aria-label="Bài đọc">${r.passage.map(p => `<p id="p-${p.k}"><b class="pk">${p.k}</b>${p.s.map((t, i) => `<span id="s-${p.k}${i + 1}">${sent(t)}</span>`).join(' ')}</p>`).join('')}<p class="note">${esc(r.note)}</p></article>
    <section class="qbox" aria-label="Câu hỏi"><p class="rule"><b>TRUE</b> nếu câu khớp với bài, <b>FALSE</b> nếu trái với bài, <b>NOT GIVEN</b> nếu bài không nhắc đến.</p>
    <div id="score" aria-live="polite"></div>
    ${r.questions.map((q, i) => `<div class="q" id="q${i}"><p><b>${i + 1}.</b> ${esc(q.q)}</p><div class="tf" role="group" aria-label="Câu ${i + 1}">${KEYS.map(k => `<button type="button" data-q="${i}" data-k="${k}" aria-pressed="false">${k}</button>`).join('')}</div><div class="why"></div></div>`).join('')}
    <div class="row"><button class="b p" id="chk" disabled>Trả lời hết ${r.questions.length} câu để nộp</button></div></section></div>`;
  document.querySelectorAll('.gl').forEach(b => b.onclick = () => { say(b.dataset.g); toast(b.dataset.g + ': ' + r.gloss[b.dataset.g]); });
  document.querySelectorAll('.tf button').forEach(b => b.onclick = () => {
    ans[b.dataset.q] = b.dataset.k;
    b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    const left = r.questions.length - Object.keys(ans).length;
    $('#chk').disabled = left > 0; $('#chk').textContent = left ? `Còn ${left} câu chưa trả lời` : 'Nộp bài';
  });
  const show = e => { document.querySelectorAll('.ev').forEach(x => x.classList.remove('ev')); const el = $('#s-' + e) || $('#p-' + e); el.classList.add('ev'); el.scrollIntoView({ block: 'center' }); };
  $('#chk').onclick = () => {
    let right = 0;
    r.questions.forEach((q, i) => {
      const ok = ans[i] === q.a, el = $('#q' + i); if (ok) right++;
      el.querySelectorAll('.tf button').forEach(b => { b.disabled = true; if (b.dataset.k === q.a) b.classList.add('ok'); else if (b.dataset.k === ans[i]) b.classList.add('no'); });
      el.querySelector('.why').innerHTML = `<p><b class="${ok ? 'good' : 'bad'}">${ok ? 'Đúng.' : 'Chưa đúng, đáp án là ' + q.a + '.'}</b> ${esc(q.why)}</p><button type="button" class="b s">Xem trong đoạn ${q.e[0]}</button>`;
      el.querySelector('.why button').onclick = () => show(q.e);
    });
    if (right) award(right * 10);
    best('doc-' + r.id, 'practice', Math.round(right / r.questions.length * 100));
    $('#score').innerHTML = `<div class="done"><div class="big">${right}/${r.questions.length}</div><p>Xem giải thích dưới từng câu.</p></div>`;
    $('#chk').textContent = 'Làm lại'; $('#chk').onclick = () => { readingPage(r); scrollTo(0, 0); };
    $('#score').scrollIntoView({ block: 'center' });
  };
}

/* ---------- học viên và nộp kết quả ---------- */
const dlg = $('#dlg');
function login(then) {
  dlg.innerHTML = `<form id="lf"><h2>Chào em! 👋</h2><p class="muted" style="margin:6px 0 0">Nhập tên và lớp để lưu tiến độ trên máy này.</p><label>Họ và tên<input id="ln" required maxlength="60" autocomplete="name" value="${esc(user?.name)}"></label><label>Lớp<input id="lc" required maxlength="30" autocomplete="off" placeholder="Ví dụ: FT01" value="${esc(user?.cls)}"></label><div class="row"><button type="button" class="b" id="lx">Để sau</button><button class="b p">Bắt đầu học</button></div></form>`;
  dlg.showModal(); $('#lx').onclick = () => dlg.close();
  $('#lf').onsubmit = e => { e.preventDefault(); const guest = !user && S.xp ? S : null;
    user = { name: $('#ln').value.trim(), cls: $('#lc').value.trim().toUpperCase() }; if (!user.name || !user.cls) return;
    store.set('user', user); S = store.get('p.' + uid()) || guest || fresh(); if (guest) store.set('p.khach', fresh()); save(); dlg.close(); then ? then() : route(); };
}
function report() {
  if (!user) return login(report);
  const ls = LESSONS.filter(l => S.a[l.id]), weak = allWords().filter(w => S.w[w.key]?.b === 0).slice(0, 15);
  const txt = [`KẾT QUẢ FAST TRACK IVY`, `Học viên: ${user.name} · Lớp: ${user.cls}`, `Ngày: ${new Date().toLocaleDateString('vi-VN')}`, `Level ${level()} · ${S.xp} điểm · Streak ${$('#streak').textContent} ngày`, `Đã thuộc: ${$('#known').textContent}/${allWords().length} từ`, '', 'Bài đã học:', ...(ls.length ? ls.map(l => { const a = S.a[l.id]; return `- ${l.id} ${l.title}: Learn ${a.learn || 0}%, Game ${a.game || 0}%, Practice ${a.practice || 0}%`; }) : ['- Chưa có']), ...READINGS.filter(r => S.a['doc-' + r.id]).map(r => `- Bài đọc ${r.title}: ${S.a['doc-' + r.id].practice}%`), ...writingReport(), ...(weak.length ? ['', 'Từ cần ôn thêm: ' + weak.map(w => w.en).join(', ')] : [])].join('\n');
  dlg.innerHTML = `<h2>Nộp kết quả</h2><p class="muted" style="margin:6px 0 0">Sao chép rồi gửi cho giáo viên qua Zalo.</p><textarea readonly aria-label="Nội dung kết quả">${esc(txt)}</textarea><div class="row"><button class="b" id="rx">Đóng</button><button class="b p" id="rc">Sao chép</button></div>`;
  dlg.showModal(); $('#rx').onclick = () => dlg.close();
  $('#rc').onclick = async () => { const ta = dlg.querySelector('textarea'); try { await navigator.clipboard.writeText(txt); } catch { ta.select(); document.execCommand('copy'); } $('#rc').textContent = 'Đã sao chép ✓'; };
}
$('#bUser').onclick = () => Lop.bat ? LopHS.mo() : login(); $('#bReport').onclick = report;

/* ---------- điều hướng ---------- */
function route() {
  stop(); wtStop(); window.speechSynthesis?.cancel();
  const h = location.hash.slice(1), [a, b, c] = h.split('-');
  if (LopHS.chan(h)) return head();
  if (a === 'w') weekPage(WEEKS.find(w => w.n == b));
  else if (a === 'l') lessonPage(LESSONS.find(l => l.id === h.split('-').slice(3).join('-')), b, c);
  else if (a === 'r') readingPage(READINGS.find(r => r.id === b));
  else if (a === 's') skillPage(b);
  else if (a === 't') writingPage(WRITINGS.find(u => u.id === b), c, h.split('-')[3]);
  else if (a === 'review') reviewPage(); else home();
  head();
}
// Bấm lại đúng phần đang mở thì quay về đầu phần đó
addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a && !e.defaultPrevented && a.getAttribute('href') === location.hash) route(); });
let lastBase = '';
addEventListener('hashchange', () => { route(); const base = location.hash.replace(/^#l-[a-z]+/, '#l'); if (base !== lastBase) scrollTo(0, 0); lastBase = base; });
(async () => {
  try {
    const get = async f => { const r = await fetch('data/' + f, { cache: 'no-cache' }); if (!r.ok) throw Error(f); return r; };
    const [cur, r, l, ipa, rp] = await Promise.all([get('curriculum.json').then(x => x.json()), get('reading.txt').then(x => x.text()), get('listening.txt').then(x => x.text()), get('ipa.json').then(x => x.json()), get('reading-practice.json').then(x => x.json())]);
    WEEKS = cur.weeks; LESSONS = [...parse(r), ...parse(l)]; IPA = ipa; READINGS = rp; WRITINGS = await get('writing-practice.json').then(x => x.json()); route();
  } catch (e) { console.error(e); app.innerHTML = '<p class="empty">Chưa tải được bài học. Em kiểm tra mạng rồi tải lại trang nhé.</p>'; }
})();
