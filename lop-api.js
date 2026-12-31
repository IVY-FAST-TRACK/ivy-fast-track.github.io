/* Gọi máy chủ lớp học (google/lop-hoc.gs) và giữ phiên đăng nhập. Dùng chung cho trang học sinh, trang giáo viên, trang làm bài. */
'use strict';
const Lop = (() => {
  const API = window.IVY_API || '', K = 'ftivy.lop';
  const doc = k => { try { return JSON.parse(localStorage.getItem(K + '.' + k)); } catch { return null; } };
  const ghi = (k, v) => { try { v === null ? localStorage.removeItem(K + '.' + k) : localStorage.setItem(K + '.' + k, JSON.stringify(v)); } catch { } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function goi(viec, d = {}, keepalive = false) {
    const the = doc('the'); let r;
    /* đã đăng xuất hoặc đổi tài khoản trong lúc chờ: bỏ câu trả lời, không để lẫn dữ liệu sang người khác */
    const cu = () => { if (doc('the') !== the) { const e = new Error('Đã đổi tài khoản.'); e.cu = true; throw e; } };
    try {
      if (window.IVY_DEMO) r = await window.IVY_DEMO({ ...d, viec, the });
      else r = await (await fetch(API, { method: 'POST', body: JSON.stringify({ ...d, viec, the }), keepalive })).json(); // không đặt header để trình duyệt khỏi hỏi trước (CORS)
    } catch { cu(); throw new Error('Chưa kết nối được. Kiểm tra mạng rồi thử lại nhé.'); }
    cu();
    if (!r.ok) { if (r.loi === 'phien') { ra(); const e = new Error('Phiên đăng nhập đã hết. Đăng nhập lại nhé.'); e.phien = true; throw e; } throw new Error(r.loi); }
    if (r.the) ghi('the', r.the);
    if (r.toi && (viec === 'vao' || viec === 'caidat')) ghi('toi', r.toi);
    return r;
  }
  const toi = () => doc('the') ? doc('toi') : null;
  function ra() { ['the', 'toi', 'giao', 'cho'].forEach(k => ghi(k, null)); }

  /* ---------- gửi điểm ---------- */
  /* hàng đợi nằm trong localStorage nên mất mạng cũng không mất điểm */
  let hen;
  function nop(bai, diem, chitiet = '', lan = true) {
    if (toi()?.vai !== 'hs') return;
    const q = doc('cho') || {}, c = q[bai]; q[bai] = { bai, diem: c ? Math.max(c.diem, diem) : diem, chitiet: chitiet || c?.chitiet || '', lan: lan || !!c?.lan }; ghi('cho', q);
    const g = doc('giao'); if (g) { const k = g.kq[bai] ||= { cao: 0, lan: 0 }; k.cao = Math.max(k.cao, diem); k.cho = chitiet.startsWith('Chưa chấm'); if (lan) k.lan++; ghi('giao', g); }
    clearTimeout(hen); hen = setTimeout(day, lan ? 300 : 4000);
  }
  let dangGui = false;
  async function day(cuoi = false) {
    clearTimeout(hen); const q = doc('cho'), ds = q && Object.values(q); if (!ds?.length || dangGui || !toi()) return;
    dangGui = true; ghi('cho', null);
    try { await goi('nop', { ds }, cuoi); }
    catch (e) { if (!e.phien && !e.cu) { const n = doc('cho') || {}; ds.forEach(x => { if (!n[x.bai] || n[x.bai].diem < x.diem) n[x.bai] = x; }); ghi('cho', n); hen = setTimeout(day, 30000); } }
    finally { dangGui = false; }
    if (doc('cho')) { clearTimeout(hen); hen = setTimeout(day, 5000); }
  }
  addEventListener('online', () => day());
  addEventListener('visibilitychange', () => { if (document.hidden) day(true); });

  /* ---------- form đăng nhập ---------- */
  function dangNhap(el, xong, { giaoVien = false, loi = '' } = {}) {
    el.innerHTML = `<div class="stage login"><h1>${giaoVien ? 'Giáo viên đăng nhập' : 'Đăng nhập'}</h1><p class="muted">${giaoVien ? 'Quản lý lớp, giao bài và xem điểm.' : 'Học sinh dùng tên đăng nhập và mật khẩu giáo viên đã gửi. Giáo viên cũng đăng nhập ở đây.'}</p>
      <form id="lgf"><label for="lgu">Tên đăng nhập</label><input id="lgu" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required maxlength="40">
      <label for="lgp">Mật khẩu</label><input id="lgp" name="password" type="password" autocomplete="current-password" required maxlength="100">
      <p class="lgerr" role="alert">${esc(loi)}</p><button class="b p" id="lgb">Đăng nhập</button></form>
      <p class="muted lgmore">${giaoVien ? '<a href="./">Trang học sinh</a> · <button type="button" class="lnk" id="lgs">Cài đặt lần đầu</button>' : 'Quên mật khẩu thì em nhờ giáo viên đặt lại. <a href="giao-vien.html">Dành cho giáo viên</a>'}</p></div>`;
    const $ = s => el.querySelector(s);
    $('#lgf').onsubmit = async e => {
      e.preventDefault(); const b = $('#lgb'); b.disabled = true; b.textContent = 'Đang đăng nhập…'; $('.lgerr').textContent = '';
      try { const r = await goi('vao', { ma: $('#lgu').value, mk: $('#lgp').value }); xong(r.toi); }
      catch (x) { $('.lgerr').textContent = x.message; b.disabled = false; b.textContent = 'Đăng nhập'; }
    };
    if (giaoVien) $('#lgs').onclick = () => caiDat(el, xong);
  }
  function caiDat(el, xong) {
    el.innerHTML = `<div class="stage login"><h1>Tài khoản giáo viên đầu tiên</h1><p class="muted">Mã cài đặt nằm trong nhật ký sau khi chạy hàm caiDat của script.</p>
      <form id="cdf"><label for="cdc">Mã cài đặt</label><input id="cdc" autocomplete="off" required maxlength="12"><label for="cdn">Họ tên</label><input id="cdn" autocomplete="name" required maxlength="60">
      <label for="cdu">Tên đăng nhập</label><input id="cdu" autocomplete="username" autocapitalize="off" spellcheck="false" required maxlength="30"><label for="cdp">Mật khẩu (ít nhất 6 ký tự)</label><input id="cdp" type="password" autocomplete="new-password" minlength="6" required maxlength="100">
      <p class="lgerr" role="alert"></p><button class="b p">Tạo tài khoản</button></form></div>`;
    const $ = s => el.querySelector(s);
    $('#cdf').onsubmit = async e => { e.preventDefault(); try { const r = await goi('caidat', { macai: $('#cdc').value, ten: $('#cdn').value, ma: $('#cdu').value, mk: $('#cdp').value }); xong(r.toi); } catch (x) { $('.lgerr').textContent = x.message; } };
  }
  /* hộp thoại tài khoản: đổi mật khẩu, đăng xuất */
  function taiKhoan(dlg, thoat) {
    const t = toi();
    dlg.innerHTML = `<h2>${esc(t.ten)}</h2><p class="muted" style="margin:4px 0 0">${t.vai === 'gv' ? 'Giáo viên' : 'Lớp ' + esc(t.lop)} · tên đăng nhập: ${esc(t.ma)}</p>
      ${t.vai !== 'gv' ? '<p class="muted" style="margin-top:14px">Mật khẩu do giáo viên đặt. Muốn đổi, em nhờ giáo viên nhé.</p>' : `<details style="margin-top:14px"><summary>Đổi mật khẩu</summary><form id="mkf"><input type="hidden" autocomplete="username" value="${esc(t.ma)}"><label>Mật khẩu hiện tại<input id="mk1" type="password" autocomplete="current-password" required></label><label>Mật khẩu mới<input id="mk2" type="password" autocomplete="new-password" minlength="6" required></label><p class="lgerr" role="alert"></p><button class="b">Đổi mật khẩu</button></form></details>`}
      <div class="row"><button type="button" class="b" id="tkx">Đóng</button><button type="button" class="b p" id="tko">Đăng xuất</button></div>`;
    dlg.showModal(); const $ = s => dlg.querySelector(s);
    $('#tkx').onclick = () => dlg.close();
    $('#tko').onclick = async () => { $('#tko').disabled = true; await day(); ra(); dlg.close(); thoat(); };
    if (t.vai === 'gv') $('#mkf').onsubmit = async e => { e.preventDefault(); const p = $('.lgerr'); try { await goi('doimk', { cu: $('#mk1').value, moi: $('#mk2').value }); $('#mkf').innerHTML = '<p class="good">Đã đổi mật khẩu.</p>'; } catch (x) { p.textContent = x.message; } };
  }
  const homNay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const ngay = s => s ? s.split('-').reverse().join('/') : '';
  /* 4 kĩ năng, dùng chung cho trang chính, trang học sinh và trang giáo viên */
  const KN = { listening: ['🎧', 'Listening'], reading: ['📖', 'Reading'], writing: ['✍️', 'Writing'], speaking: ['🗣️', 'Speaking'] };
  const oKN = (the, phu, dang = '') => `<div class="kns">${Object.entries(KN).map(([k, [i, n]]) => `<${the(k)} class="knang" ${k === dang ? 'aria-current="true"' : ''}><span class="em" aria-hidden="true">${i}</span><span><b>${n}</b><small>${phu(k)}</small></span></${the(k).split(' ')[0]}>`).join('')}</div>`;
  /* lộ trình trong data/curriculum.json. Mỗi mục là mã bài Cambridge (C17T2-P1) hoặc "tên bài|nguồn" */
  const TUAN = 20, laMa = x => /^C\d+T\d-[PS]\d$/.test(x);
  const nguon = id => { const m = id.match(/^C(\d+)T(\d)-([PS])(\d)$/); return m ? `Cam ${m[1]}, Test ${m[2]}, ${m[3] === 'P' ? 'Passage' : 'Section'} ${m[4]}` : ''; };
  const maTuan = w => ['reading', 'listening'].flatMap(k => [...w[k].while, ...w[k].post, ...(w[k].extra || [])]).filter(laMa);
  const oTuan = chon => `<option value="">Không xếp tuần</option>${Array.from({ length: TUAN }, (_, i) => `<option value="${i + 1}" ${i + 1 === +chon ? 'selected' : ''}>Tuần ${i + 1}</option>`).join('')}`;
  return { KN, oKN, laMa, nguon, maTuan, oTuan, bat: !!(API || window.IVY_DEMO), goi, toi, ra, doc, ghi, nop, day, dangNhap, taiKhoan, esc, homNay, ngay };
})();
