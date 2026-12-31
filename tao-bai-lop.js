/* Lưu bài vào kho của lớp ngay từ trang tạo bài tập, và mở lại bài trong kho để sửa. */
'use strict';
window.LopKho = Lop.bat && (() => {
  const esc = Lop.esc, [k0, t0] = location.hash.slice(1).split('-'), knMoi = Lop.KN[k0] ? k0 : 'reading', tuanMoi = Lop.KN[k0] ? t0 : ''; // #reading-3: thêm bài Reading cho tuần 3
  const d = document.createElement('dialog'); d.className = 'card khodlg'; document.body.append(d);
  /* ex: bài đang sửa; nguon: {id, kn, tuan} nếu bài đã có trong kho; xong(id, kn, tuan) chạy sau khi lưu */
  function mo(ex, cau, nguon, xong) {
    const dong = () => d.close(), t = Lop.toi(); if (!d.open) d.showModal();
    if (t?.vai !== 'gv') {
      d.innerHTML = '<div id="lkd"></div><div class="row" style="justify-content:center"><button type="button" class="b" id="lkx">Đóng</button></div>'; d.querySelector('#lkx').onclick = dong;
      return Lop.dangNhap(d.querySelector('#lkd'), () => mo(ex, cau, nguon, xong), { giaoVien: true, loi: t ? 'Tài khoản này là của học sinh. Đăng nhập bằng tài khoản giáo viên nhé.' : '' });
    }
    d.innerHTML = `<h2>${nguon ? 'Lưu thay đổi vào kho' : 'Lưu vào kho bài'}</h2><p style="margin:0">${nguon ? 'Nếu bài đang được giao, học sinh thấy ngay bản mới. Điểm đã nộp vẫn được giữ.' : 'Lưu xong học sinh chưa thấy bài. Khi cần, thầy cô mở Kho bài để giao cho lớp hoặc từng em.'}</p>
      <label for="lkt">Tên bài</label><input type="text" id="lkt" maxlength="150" value="${esc(ex.title)}"><label for="lkw">Tuần</label><select id="lkw">${Lop.oTuan(nguon ? nguon.tuan : tuanMoi)}</select><label for="lkk">Kĩ năng</label><select id="lkk">${Object.entries(Lop.KN).map(([k, x]) => `<option value="${k}" ${k === (nguon?.kn || knMoi) ? 'selected' : ''}>${x[1]}</option>`).join('')}</select>
      <label for="lkm">Link file nghe hoặc video (không bắt buộc)</label><input type="text" id="lkm" inputmode="url" placeholder="https://…" value="${esc(ex.media)}"><p class="lgerr" role="alert"></p>
      <div class="row" style="margin-top:14px"><button type="button" class="b p" data-l="">${nguon ? 'Lưu thay đổi' : 'Lưu vào kho'}</button><button type="button" class="b" data-l="giao">Lưu và giao bài</button>${nguon ? '<button type="button" class="b" data-l="moi">Lưu thành bài mới</button>' : ''}<button type="button" class="b" id="lkx">Hủy</button></div>`;
    const $ = s => d.querySelector(s), loi = m => $('.lgerr').textContent = m; $('#lkx').onclick = dong;
    d.querySelectorAll('[data-l]').forEach(b => b.onclick = async () => {
      const ten = $('#lkt').value.trim(), media = $('#lkm').value.trim(), kn = $('#lkk').value, tuan = $('#lkw').value, cu = b.textContent, sua = nguon && b.dataset.l !== 'moi';
      if (!ten) return loi('Thầy cô đặt tên bài nhé.'); if (media && !/^https:\/\/\S+$/.test(media)) return loi('Link cần bắt đầu bằng https://');
      const nut = d.querySelectorAll('button'); nut.forEach(x => x.disabled = true); b.textContent = 'Đang lưu…'; loi('');
      try {
        ex.title = ten; if (media) ex.media = media; else delete ex.media;
        const r = await Lop.goi(sua ? 'g_suabai' : 'g_luubai', { id: nguon?.id, ten, cau, kn, tuan, goi: await Bai.pack(ex) });
        dong(); xong(r.id, kn, tuan); if (b.dataset.l === 'giao') location.href = 'giao-vien.html#kho-' + r.id;
      } catch (e) { if (e.phien) return mo(ex, cau, nguon, xong); loi(e.message); nut.forEach(x => x.disabled = false); b.textContent = cu; }
    });
  }
  async function tai(el, id) { // lấy bài trong kho về để sửa, chưa đăng nhập thì hỏi trước
    if (Lop.toi()?.vai !== 'gv') return new Promise(ok => Lop.dangNhap(el, () => ok(tai(el, id)), { giaoVien: true }));
    el.innerHTML = '<p class="muted">Đang mở bài trong kho…</p>';
    try { const r = await Lop.goi('bai', { id }); return { ex: await Bai.unpack(r.goi), kn: r.kn, tuan: r.tuan }; }
    catch (e) { if (e.phien) return tai(el, id); throw e; }
  }
  return { mo, tai };
})();
