/* Writing Task 1. Nội dung nằm trong data/writing-practice.json. Dùng chung các hàm của app.js. */
'use strict';
let WRITINGS = [];
const wtKey = u => 'task1-' + u.id;
const wtPct = u => { const a = S.a[wtKey(u)] || {}, k = [...u.sets.map(s => s.id), 'write']; return Math.round(k.reduce((s, x) => s + (a[x] || 0), 0) / k.length); };
/* đã làm hết các bài tập và nộp bài viết */
const wtXong = u => { const a = S.a[wtKey(u)] || {}; return [...u.sets.map(s => s.id), 'write'].every(k => k in a); };
const wtLop = () => typeof Lop !== 'undefined' && Lop.bat && Lop.toi()?.vai === 'hs';
const wtBold = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const wtCount = t => (t.match(/[A-Za-z0-9À-ỹ%]+(?:[.,'’\-][A-Za-z0-9À-ỹ]+)*/g) || []).length;
const WT_COLOR = ['#BB0000', '#13568F', '#A86200'];
let wtTimer = null, wtOff = null;
function wtStop() { clearInterval(wtTimer); wtTimer = null; wtOff?.(); wtOff = null; }

function writingList(w) {
  const us = WRITINGS.filter(u => u.week === w.n);
  return us.length ? `<div class="list">${us.map(u => `<a class="les" href="#t-${u.id}"><span class="ph While">Unit ${u.unit}</span><span><b>${esc(u.title)}</b><small>${esc(u.type)} · ${u.sets.length} bài tập, 1 đề viết</small></span><span class="pct">${wtPct(u)}%</span></a>`).join('')}</div>` : '';
}
const writingSection = w => { const l = writingList(w); return l && `<div class="sec"><h2>📈 Bài học Writing Task 1</h2></div>${l}`; };
const writingReport = () => WRITINGS.filter(u => S.a[wtKey(u)]).map(u => { const a = S.a[wtKey(u)]; return `- Writing Task 1 Unit ${u.unit}: ${u.sets.map(s => `${s.name} ${a[s.id] || 0}%`).join(', ')}, Bài viết ${a.write ? 'đã xong' : 'chưa xong'}`; });

/* ---------- biểu đồ ---------- */
function wtMark(k, x, y, c) {
  return k === 0 ? `<circle cx="${x}" cy="${y}" r="4.5" fill="${c}"/>` : k === 1 ? `<rect x="${x - 4.5}" y="${y - 4.5}" width="9" height="9" fill="${c}"/>` : `<path d="M${x} ${y - 5.5}l5.5 10h-11z" fill="${c}"/>`;
}
function wtDraw(el, c) {
  const W = Math.max(280, el.clientWidth), H = Math.min(340, Math.max(250, W * .62)), L = 34, R = 18, T = 42, B = 30;
  const X = i => L + 14 + (W - L - R - 14) * i / (c.years.length - 1), Y = v => H - B - (H - T - B) * v / c.max, last = c.years.indexOf(c.lastReal);
  let g = `<rect x="${X(last)}" y="${T - 16}" width="${W - R + 8 - X(last)}" height="${H - B - T + 16}" fill="#FFF4F4"/><text x="${X(last) + 6}" y="${T - 22}" class="ax fc">Dự báo</text><text x="2" y="${T - 22}" class="ax">${esc(c.axis)}</text>`;
  for (let v = 0; v <= c.max; v += c.step) g += `<line x1="${L}" x2="${W - R + 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? '#E6E0DC' : '#8b8580'}"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end" class="ax">${v}</text>`;
  c.years.forEach((y, i) => g += `<text x="${X(i)}" y="${H - 9}" text-anchor="middle" class="ax">${y}</text>`);
  const pts = (s, a, b) => s.data.slice(a, b).map((v, i) => X(i + a) + ',' + Y(v)).join(' ');
  c.series.forEach((s, k) => g += `<polyline points="${pts(s, 0, last + 1)}" class="ln" stroke="${WT_COLOR[k]}"/><polyline points="${pts(s, last)}" class="ln" stroke-dasharray="6 5" stroke="${WT_COLOR[k]}"/>`);
  c.series.forEach((s, k) => s.data.forEach((v, i) => {
    const above = c.series.some((o, j) => j !== k && o.data[i] > v && Y(v) - Y(o.data[i]) < 32);
    g += wtMark(k, X(i), Y(v), WT_COLOR[k]) + `<text x="${X(i)}" y="${Y(v) + (above ? 20 : -10)}" text-anchor="middle" class="val" fill="${WT_COLOR[k]}">${v}</text>`;
  }));
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(c.series.map(s => s.name + ': ' + s.data.map((v, i) => c.years[i] + ' ' + v + c.unit).join(', ')).join('. '))}">${g}</svg>`;
}
const wtChart = c => `<p class="wprompt">${esc(c.prompt)}</p><div class="wkey">${c.series.map((s, k) => `<span><svg width="26" height="14" aria-hidden="true"><line x1="0" x2="26" y1="7" y2="7" stroke="${WT_COLOR[k]}" stroke-width="2.5"/>${wtMark(k, 13, 7, WT_COLOR[k])}</svg>${esc(s.name)}</span>`).join('')}</div><div class="wchart"></div>`;
function wtMount(c) {
  const el = document.querySelector('.wchart'); let w = 0;
  const go = () => { if (el.clientWidth !== w) { w = el.clientWidth; wtDraw(el, c); } };
  go(); addEventListener('resize', go); wtOff = () => removeEventListener('resize', go);
}

/* ---------- trang bài học ---------- */
function writingPage(u, tab = 'learn', sub) {
  wtStop();
  if (!u) return home();
  const T = [['learn', '01 Learn'], ['practice', '02 Practice'], ['write', '03 Write']];
  if (!T.some(t => t[0] === tab)) tab = 'learn';
  app.innerHTML = `<a class="back" href="#w-${u.week}">← Tuần ${u.week}</a>
    <div class="whead"><span class="em">📈</span><div><h1>Writing Task 1 · Unit ${u.unit}: ${esc(u.title)}</h1><p>${esc(u.type)}</p></div></div>
    <nav class="tabs" aria-label="Các phần của bài">${T.map(([k, n]) => `<a href="#t-${u.id}-${k}" ${k === tab ? 'class="on" aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div id="box"></div>`;
  ({ learn: wtLearn, practice: wtPractice, write: wtWrite })[tab](u, sub);
}
function wtLearn(u) {
  const sec = (n, h, b, c = '') => `<section class="wsec ${c}"><h2>${n}. ${h}</h2>${b}</section>`;
  box(`<div class="wlearn">
    ${sec(1, 'Đọc đề: tìm chủ thể, đơn vị, thời gian', `<div class="wtwo"><div>${wtChart(u.chart)}<p class="wnote">${esc(u.note)}</p></div><dl class="wdl">${u.analyse.map(a => `<div><dt>${esc(a[0])}</dt><dd><b>${esc(a[1])}</b><br>${esc(a[2])}</dd></div>`).join('')}</dl></div>`)}
    ${sec(2, 'Chọn thì theo mốc thời gian', `<div class="wcols">${u.tenses.map(t => `<div><small>${esc(t[0])}</small><h3>${esc(t[1])}</h3><p>${wtBold(t[2])}</p></div>`).join('')}</div>`)}
    ${sec(3, 'Năm cấu trúc viết số liệu dự báo', `<ul class="wrows">${u.future.map(f => `<li><h3>${esc(f[0])}</h3><p>${wtBold(f[1])}<small>${esc(f[2])}</small></p></li>`).join('')}</ul>`)}
    ${sec(4, 'Từ chỉ xu hướng', `<div class="wvoc"><table><thead><tr><th></th><th>Động từ, trạng từ</th><th>Danh từ, tính từ</th></tr></thead><tbody>${u.vocab.map(v => `<tr>${v.map((x, i) => i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`)}
    ${u.joins ? sec(5, 'Nối nhiều thay đổi trong một câu', `<ul class="wrows">${u.joins.map(f => `<li><h3>${esc(f[0])}</h3><p>${wtBold(f[1])}<small>${esc(f[2])}</small></p></li>`).join('')}</ul>`) : ''}
    ${sec(u.joins ? 6 : 5, 'Bài mẫu theo bố cục 4 phần', `<div class="wmodel">${u.model.map(m => `<div><div><h3>${esc(m[0])}</h3><small>${esc(m[1])}</small></div><p>${wtBold(m[2])}</p></div>`).join('')}</div><p class="wnote">${wtCount(u.model.map(m => m[2]).join(' '))} từ. Phần in đậm là cụm em có thể dùng lại cho đề khác.</p>`)}
    <div class="row"><a class="b p" href="#t-${u.id}-practice">Sang phần Practice</a></div></div>`);
  wtMount(u.chart);
}
function wtPractice(u, sub) {
  const s = u.sets.find(x => x.id === sub);
  if (s) return wtSet(u, s);
  const a = S.a[wtKey(u)] || {};
  box(`<div class="modes">${u.sets.map(s => `<a class="mode" href="#t-${u.id}-practice-${s.id}"><span>${s.icon}</span><b>${esc(s.name)}</b><small>${esc(s.desc)}</small><em>${s.items.length} câu${a[s.id] != null ? ` · cao nhất ${a[s.id]}%` : ''}</em></a>`).join('')}</div>`);
}
const wtNorm = t => norm(t).replace(/[.,!?]+$/, '').trim();
function wtSet(u, s) {
  const typed = !!s.items[0].a, ans = {}, n = s.items.length, opts = typed ? [] : s.items.map(q => shuffle(q.o));
  const gap = t => esc(t).replace('_____', '<span class="wgap"></span>');
  box(`<a class="back" href="#t-${u.id}-practice">← Các bài tập khác</a><div class="read"><div class="pass wpass">${wtChart(u.chart)}</div>
    <section class="qbox" aria-label="Câu hỏi"><h2>${s.icon} ${esc(s.name)}</h2><p class="rule" style="margin-top:6px">${typed ? 'Viết phần còn thiếu để câu mới giữ nguyên nghĩa, dùng từ cho sẵn (được đổi dạng từ).' : esc(s.desc)}</p><div id="score" aria-live="polite"></div>
    ${s.items.map((q, i) => `<div class="q" id="q${i}"><p>${typed ? `<b>${i + 1}.</b> ${esc(q.from)}</p><p class="wq2">→ ${gap(q.q)} <span class="wkw">${esc(q.key)}</span></p><input class="win" id="in${i}" data-q="${i}" aria-label="Câu ${i + 1}" autocomplete="off" autocapitalize="off" spellcheck="false">` : `<b>${i + 1}.</b> ${gap(q.q)}</p><div class="wopts" role="group" aria-label="Câu ${i + 1}">${opts[i].map((o, j) => `<button type="button" data-q="${i}" data-j="${j}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>`}<div class="why"></div></div>`).join('')}
    <div class="row"><button class="b p" id="chk" disabled></button></div></section></div>`);
  wtMount(u.chart);
  const upd = () => { const left = n - Object.values(ans).filter(v => v !== '').length; $('#chk').disabled = left > 0; $('#chk').textContent = left ? `Còn ${left} câu chưa trả lời` : 'Nộp bài'; };
  upd();
  document.querySelectorAll('.wopts button').forEach(b => b.onclick = () => { ans[b.dataset.q] = opts[b.dataset.q][b.dataset.j]; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); upd(); });
  document.querySelectorAll('.win').forEach(e => e.oninput = () => { ans[e.dataset.q] = e.value.trim(); upd(); });
  $('#chk').onclick = () => {
    let right = 0;
    s.items.forEach((q, i) => {
      const key = typed ? q.a[0] : q.o[0], ok = typed ? q.a.some(a => wtNorm(a) === wtNorm(ans[i])) : ans[i] === key, el = $('#q' + i); if (ok) right++;
      el.querySelectorAll('.wopts button').forEach(b => { b.disabled = true; const v = opts[i][b.dataset.j]; if (v === key) b.classList.add('ok'); else if (v === ans[i]) b.classList.add('no'); });
      if (typed) { const f = $('#in' + i); f.readOnly = true; f.classList.add(ok ? 'ok' : 'no'); }
      el.querySelector('.why').innerHTML = `<p><b class="${ok ? 'good' : 'bad'}">${ok ? 'Đúng.' : typed ? 'Chưa khớp. Đáp án gợi ý: ' + esc(key) + '.' : 'Chưa đúng.'}</b> ${esc(q.why)}</p>`;
    });
    if (right) award(right * 10);
    best(wtKey(u), s.id, Math.round(right / n * 100));
    const nx = u.sets[u.sets.indexOf(s) + 1];
    $('#score').innerHTML = `<div class="done"><div class="big">${right}/${n}</div><p>Xem giải thích dưới từng câu.</p></div>`;
    $('#chk').textContent = 'Làm lại'; $('#chk').onclick = () => { writingPage(u, 'practice', s.id); scrollTo(0, 0); };
    $('#chk').insertAdjacentHTML('afterend', `<a class="b" href="#t-${u.id}-${nx ? 'practice-' + nx.id : 'write'}">${nx ? 'Bài tiếp theo: ' + esc(nx.name) : 'Sang phần Write'}</a>`);
    $('#score').scrollIntoView({ block: 'center' });
  };
}

/* ---------- viết bài ---------- */
const WT_FUTURE = /\b((is|are)\s+(\w+\s+)?(projected|predicted|expected|forecast|forecasted|estimated|anticipated|likely)\b|will\b|(projected|expected|predicted)\s+\w+)/i;
function wtWrite(u) {
  const w = u.write, dk = 'draft.' + uid() + '.' + wtKey(u), d = store.get(dk) || { t: '', c: [] };
  box(`<div class="read"><div class="pass wpass">${wtChart(w.chart)}<p class="wnote">${esc(u.note)}</p></div>
    <section class="qbox" aria-label="Bài viết"><div class="srow"><span>Ít nhất ${w.words} từ, ${w.minutes} phút</span><span><b id="wt">${w.minutes}:00</b> <button class="b s" id="wgo" type="button">Bấm giờ</button></span></div>
    <details><summary>Gợi ý dàn ý</summary><dl class="wdl">${w.plan.map(p => `<div><dt>${esc(p[0])}</dt><dd>${esc(p[1])}</dd></div>`).join('')}</dl></details>
    <label for="wta" class="wlab">Bài viết của em</label><textarea id="wta" class="wta" spellcheck="false" placeholder="The line graph…"></textarea>
    <div class="srow"><span id="wc"></span><span>Bài đang viết tự lưu trên máy này</span></div>
    <h3>Web kiểm tra nhanh</h3><ul class="wcheck" id="wauto"></ul>
    <h3>Em tự kiểm tra</h3><div class="wself">${w.self.map((x, i) => `<label><input type="checkbox" id="ws${i}" data-i="${i}" ${d.c.includes(i) ? 'checked' : ''}>${esc(x)}</label>`).join('')}</div>
    <div class="row"><button class="b p" id="wdone" type="button">${wtLop() ? 'Nộp bài cho giáo viên' : 'Hoàn thành và sao chép bài'}</button></div><p class="wnote" id="wmsg" aria-live="polite">${wtLop() ? 'Giáo viên đọc bài của em ở trang giáo viên.' : 'Bài được sao chép để em gửi giáo viên chấm.'} Web không chấm band.</p>
    <details id="wsam"><summary>Xem bài mẫu (nên viết xong rồi mới mở)</summary>${w.sample.map(m => `<h3>${esc(m[0])}</h3><p>${wtBold(m[1])}</p>`).join('')}<p class="wnote">${wtCount(w.sample.map(m => m[1]).join(' '))} từ.</p></details></section></div>`);
  wtMount(w.chart);
  const ta = $('#wta'); ta.value = d.t;
  let ready = false;
  const upd = () => {
    const t = ta.value, n = wtCount(t), ps = t.split(/\n+/).map(x => x.trim()).filter(Boolean), ov = ps.find(p => /\b(overall|in general|it is clear that)\b/i.test(p));
    const nums = ov && ov.replace(/\b(19|20)\d\d\b/g, '').match(/\d+/);
    const L = [[n >= w.words, `Đủ ${w.words} từ`], [ps.length >= 4, 'Chia ít nhất 4 đoạn'], [!!ov, 'Có đoạn Overview (Overall, …)'], [!!ov && !nums, 'Overview không chứa số liệu'], [WT_FUTURE.test(t), 'Có cấu trúc dự báo']];
    ready = n >= w.words;
    $('#wc').textContent = n + ' từ';
    $('#wauto').innerHTML = L.map(([ok, x]) => `<li class="${ok ? 'y' : ''}">${ok ? '✓' : '○'} ${x}</li>`).join('');
  };
  const keep = () => store.set(dk, { t: ta.value, c: [...document.querySelectorAll('.wself input:checked')].map(x => +x.dataset.i) });
  ta.oninput = () => { upd(); keep(); }; document.querySelectorAll('.wself input').forEach(x => x.onchange = keep); upd();
  $('#wgo').onclick = () => {
    clearInterval(wtTimer); const end = Date.now() + w.minutes * 6e4; $('#wgo').textContent = 'Bấm lại từ đầu'; ta.focus({ preventScroll: true });
    const tick = () => { const e = $('#wt'); if (!e) return wtStop(); const s = Math.max(0, Math.round((end - Date.now()) / 1000)); e.textContent = (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); if (!s) { clearInterval(wtTimer); toast('Hết ' + w.minutes + ' phút. Em viết nốt câu đang dở rồi kiểm tra lại nhé.'); } };
    tick(); wtTimer = setInterval(tick, 1000);
  };
  $('#wdone').onclick = async () => {
    if (!ready) { $('#wmsg').textContent = `Bài mới có ${wtCount(ta.value)} từ. Em viết đủ ${w.words} từ rồi bấm lại nhé.`; return ta.focus(); }
    const txt = `WRITING TASK 1 · UNIT ${u.unit}: ${u.title}\n${user ? `Học viên: ${user.name} · Lớp: ${user.cls}\n` : ''}Số từ: ${wtCount(ta.value)}\n\nĐề: ${w.chart.prompt}\n\n${ta.value.trim()}`;
    if (!(S.a[wtKey(u)] || {}).write) award(100);
    best(wtKey(u), 'write', 100);
    if (wtLop()) { Lop.nop('t:' + u.id, wtPct(u), `Bài viết (${wtCount(ta.value)} từ)\n\n${ta.value.trim()}`, false); $('#wmsg').textContent = wtXong(u) ? 'Đã nộp bài cho giáo viên.' : 'Đã nộp bài viết. Em làm nốt các bài tập ở phần Practice để hoàn thành Unit này nhé.'; return; }
    try { await navigator.clipboard.writeText(txt); $('#wmsg').textContent = 'Đã sao chép. Em dán vào Zalo để gửi giáo viên nhé.'; }
    catch { ta.select(); const ok = document.execCommand('copy'); $('#wmsg').textContent = ok ? 'Đã sao chép bài viết. Em dán vào Zalo để gửi giáo viên nhé.' : 'Chưa sao chép được. Em chọn toàn bộ bài rồi sao chép giúp nhé.'; }
  };
}
