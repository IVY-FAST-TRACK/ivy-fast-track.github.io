/* Trang học sinh khi web có máy chủ lớp học: phải đăng nhập, và chỉ thấy bài được giao.
   Nạp trước app.js; app.js gọi LopHS.chan() mỗi lần chuyển trang và LopHS.diem() khi có điểm mới. */
'use strict';
const LopHS = (() => {
  let gv = false, day = null, tai = null, chi = null; // day: toàn bộ bài trên web, chi: các bài được giao
  const LOAI = [['doc-', 'r:'], ['task1-', 't:'], ['task-', 'k:'], ['nghe-', 'n:']];
  const khoa = id => { const l = LOAI.find(x => id.startsWith(x[0])); return l ? l[1] + id.slice(l[0].length) : 'l:' + id; };
  /* #l-learn-2-C20T3-P3 -> l:C20T3-P3, #r-tuan1 -> r:tuan1 */
  const cuaLink = h => { const p = h.split('-'); return p[0] === 'l' ? 'l:' + p.slice(3).join('-') : 'rknt'.includes(p[0]) && p[1] ? p[0] + ':' + p[1] : ''; };
  function loc() {
    day ||= { LESSONS, READINGS, TASKS: typeof TASKS === 'undefined' ? [] : TASKS, LISTENINGS: typeof LISTENINGS === 'undefined' ? [] : LISTENINGS, WRITINGS: typeof WRITINGS === 'undefined' ? [] : WRITINGS };
    const co = (k, x) => gv || chi.has(k + x.id);
    LESSONS = day.LESSONS.filter(x => co('l:', x)); READINGS = day.READINGS.filter(x => co('r:', x));
    if (typeof TASKS !== 'undefined') TASKS = day.TASKS.filter(x => co('k:', x));
    if (typeof LISTENINGS !== 'undefined') LISTENINGS = day.LISTENINGS.filter(x => co('n:', x));
    if (typeof WRITINGS !== 'undefined') WRITINGS = day.WRITINGS.filter(x => co('t:', x));
  }
  function nhan(g) { chi = new Set(g.giao.map(x => x.bai)); loc(); }
  async function lay() { const g = await Lop.goi('cuatoi'); Lop.ghi('giao', g); Lop.ghi('toi', g.toi); vaoVai(g.toi); nhan(g); return g; }
  function vaoVai(t) { // tiến độ trên máy tách theo từng tài khoản
    gv = t.vai === 'gv'; user = { name: t.ten, cls: t.lop || 'GV', ma: t.ma }; S = store.get('p.' + uid()) || fresh();
  }
  function chuaVao(loi) {
    document.body.classList.add('chuavao');
    Lop.dangNhap(app, t => { document.body.classList.remove('chuavao'); if (t.vai === 'gv') { location.href = 'giao-vien.html'; return; } tai = null; chi = null; vaoVai(t); location.hash = '#home'; route(); }, { loi });
  }
  /* trả về true nếu đã tự vẽ trang, app.js không cần làm gì thêm */
  function chan(h) {
    if (!Lop.bat) return false;
    const t = Lop.toi(); document.body.classList.add('colop');
    if (!t) { chuaVao(); return true; }
    if (!user || user.ma !== t.ma) vaoVai(t);
    if (gv) { loc(); document.body.classList.add('lagv'); return false; }
    if (!chi) { const c = Lop.doc('giao'); if (c) nhan(c); }
    if (!tai) {
      tai = lay().then(() => { const p = location.hash.slice(1).split('-')[0]; if (!p || p === 'home' || p === 's' || p === 'w' || !xong) route(); }).catch(e => { if (e.cu) return; if (e.phien) return chuaVao(e.message); tai = null; if (!chi) { app.innerHTML = `<div class="empty">${esc(e.message)}<div class="row"><button class="b p" id="tl">Tải lại</button></div></div>`; $('#tl').onclick = route; } });
      Lop.day();
    }
    let xong = !!chi;
    if (!chi) { app.innerHTML = '<p class="muted">Đang tải bài được giao…</p>'; return true; }
    if (h.split('-')[0] === 'review') return false;
    if (h.startsWith('w-')) { const w = WEEKS.find(w => w.n == h.slice(2)); w ? trangTuan(w) : trangChinh(); return true; }
    const k = cuaLink(h);
    if (k && chi.has(k)) return false;
    trangChinh(k ? 'Bài này chưa được giao cho em.' : ''); return true;
  }
  const kyNang = x => Lop.KN[x.kn] ? x.kn : 'reading';
  /* tuần giáo viên chọn lúc giao; bài giao từ trước thì lấy theo lộ trình */
  function tuanCua(x) {
    if (WEEKS.some(w => w.n === +x.tuan)) return +x.tuan; const id = x.bai.slice(2);
    if (x.bai[0] === 'l') return WEEKS.find(w => Lop.maTuan(w).includes(id))?.n || 0;
    const n = { r: day.READINGS, k: day.TASKS, n: day.LISTENINGS, t: day.WRITINGS }[x.bai[0]]?.find(r => r.id === id)?.week; return WEEKS.some(w => w.n === n) ? n : 0;
  }
  const xong = x => x.kq && (x.bai[0] === 'l' ? x.kq.cao >= 100 : x.kq.lan > 0), tre = x => !xong(x) && x.han && x.han < Lop.homNay();
  function dsBai() { // chưa làm đứng trước, gần hạn đứng trước
    const g = Lop.doc('giao'), gop = {};
    g.giao.forEach(x => { const c = gop[x.bai]; if (!c || (x.han && (!c.han || x.han > c.han))) gop[x.bai] = x; }); // giao cả lớp lẫn riêng thì chỉ hiện một dòng
    return Object.values(gop).map(x => ({ ...x, kq: g.kq[x.bai], w: tuanCua(x) })).sort((a, b) => !!xong(a) - !!xong(b) || (a.han || '9999').localeCompare(b.han || '9999') || b.luc.localeCompare(a.luc));
  }
  const dong = x => `<a class="les" href="${esc(x.w ? x.link.replace(/^#l-learn-\d+-/, `#l-learn-${x.w}-`) : x.link)}"><span class="ph ${xong(x) ? 'Post' : 'While'}">${esc(x.loai)}</span><span><b>${esc(x.ten)}</b><small>${[x.han && `<span class="${tre(x) ? 'bad' : ''}">${tre(x) ? 'Quá hạn ' : 'Hạn '}${Lop.ngay(x.han)}</span>`, x.ghichu && esc(x.ghichu)].filter(Boolean).join(' · ')}</small></span><span class="pct">${x.kq ? x.kq.cho ? 'Đã nộp' : x.kq.cao + '%' : 'Chưa làm'}</span></a>`;
  function trangChinh(nhac = '') {
    const ds = dsBai(), can = ds.filter(x => !xong(x)), nua = can.find(x => x.w)?.w, khac = ds.filter(x => !x.w);
    app.innerHTML = `<div class="intro"><div><h1>Chào ${esc(user.name)}</h1><p>Lớp ${esc(user.cls)}. ${can.length ? `Em có ${can.length} bài cần làm.` : ds.length ? 'Em đã làm hết bài được giao.' : 'Giáo viên chưa giao bài nào.'}</p></div></div>
      ${nhac ? `<p class="empty" role="status" style="margin-bottom:18px">${esc(nhac)}</p>` : ''}
      ${khac.length ? `<div class="sec" style="margin-top:0"><h2>Bài khác</h2></div><div class="list" style="margin-bottom:28px">${khac.map(dong).join('')}</div>` : ''}
      <div class="weeks">${WEEKS.map(w => { const a = ds.filter(x => x.w === w.n), c = a.filter(x => !xong(x)).length, q = a.filter(tre).length;
        return `<a class="week ${w.n === nua ? 'next' : ''} ${a.length ? '' : 'trong'}" href="#w-${w.n}"><span class="em">${w.icon}</span><span class="w">Tuần ${w.n}${w.n === nua ? ' · làm tiếp' : ''}</span><h3>${esc(w.title)}</h3><span class="c">${c ? `${c} bài cần làm${q ? `, <b class="bad">${q} quá hạn</b>` : ''}` : a.length ? 'Đã làm hết' : 'Chưa có bài'}</span>${a.length ? `<div class="bar" role="img" aria-label="Đã làm ${a.length - c} trên ${a.length} bài"><i style="width:${(a.length - c) / a.length * 100}%"></i></div>` : ''}</a>`; }).join('')}</div>`;
  }
  function trangTuan(w) {
    const ds = dsBai().filter(x => x.w === w.n), c = ds.filter(x => !xong(x)).length;
    app.innerHTML = `<a class="back" href="#home">← Tất cả các tuần</a><div class="whead"><span class="em">${w.icon}</span><div><h1>Tuần ${w.n}: ${esc(w.title)}</h1><p>${c ? `Em còn ${c} bài cần làm` : ds.length ? 'Em đã làm hết bài tuần này. Làm lại được, web giữ điểm cao nhất.' : 'Giáo viên chưa giao bài tuần này'}</p></div></div>
      <div class="kntuans">${Object.keys(Lop.KN).map(k => { const a = ds.filter(x => kyNang(x) === k); return khungKN(k, dangBai(w, k), a.length ? `<div class="list">${a.map(dong).join('')}</div>` : '<p class="muted knt">Chưa có bài được giao.</p>'); }).join('')}</div>${chuyenTuan(w.n)}`;
  }
  /* điểm mới từ app.js: id là khóa trong S.a */
  function diem(id) {
    if (!Lop.bat || gv || !chi) return;
    const k = khoa(id), loai = k[0], x = k.slice(2); if (!chi.has(k)) return;
    let d; if (loai === 'l') { const l = LESSONS.find(l => l.id === x); d = l ? pct(l) : 0; } else if (loai === 't') { const u = WRITINGS.find(u => u.id === x); d = u ? wtPct(u) : 0; } else d = (S.a[id] || {}).practice || 0;
    /* Writing Task 1 chỉ tính là đã làm khi xong hết bài tập và đã nộp bài viết */
    const u = loai === 't' && WRITINGS.find(u => u.id === x); Lop.nop(k, d, '', loai === 't' ? !!u && wtXong(u) : loai !== 'l');
  }
  return { chan, diem, mo: () => Lop.toi() ? Lop.taiKhoan($('#dlg'), () => { tai = null; chi = null; user = null; gv = false; document.body.classList.remove('lagv'); location.hash = '#home'; route(); }) : route() };
})();
