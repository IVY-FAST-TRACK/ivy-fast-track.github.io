/* Thêm cách "Giao trong lớp" vào màn hình gửi bài của trang tạo bài tập. */
'use strict';
const knMoi = Lop.KN[location.hash.slice(1)] ? location.hash.slice(1) : 'reading';
window.LopKho = (tb, ex, data, cau) => {
  if (!Lop.bat) return;
  const s = document.createElement('section'); s.className = 'card'; s.style.marginTop = '16px';
  const gv = Lop.toi()?.vai === 'gv';
  s.innerHTML = gv ? `<h2>Giao trong lớp</h2><p>Lưu bài vào kho rồi chọn lớp. Học sinh đăng nhập là thấy, điểm tự gửi về cho thầy cô.</p><label for="lkk">Kĩ năng</label><select id="lkk">${Object.entries(Lop.KN).map(([k, x]) => `<option value="${k}" ${k === knMoi ? 'selected' : ''}>${x[1]}</option>`).join('')}</select><label for="lkm">Link file nghe hoặc video (không bắt buộc)</label><input type="text" id="lkm" inputmode="url" placeholder="https://…"><div class="row" style="margin-top:12px"><button type="button" class="b p">Lưu vào kho và giao bài</button></div><p class="lgerr" role="alert"></p>`
    : '<h2>Giao trong lớp</h2><p>Thầy cô <a href="giao-vien.html">đăng nhập trang giáo viên</a> rồi mở lại bài này để giao cho lớp và nhận điểm tự động.</p>';
  tb.querySelector('section.card').before(s); if (!gv) return;
  const b = s.querySelector('button');
  b.onclick = async () => {
    const media = s.querySelector('#lkm').value.trim(), kn = s.querySelector('#lkk').value; if (media && !/^https:\/\/\S+$/.test(media)) { s.querySelector('.lgerr').textContent = 'Link cần bắt đầu bằng https://'; return; }
    b.disabled = true; b.textContent = 'Đang lưu…';
    try { const r = await Lop.goi('g_luubai', { ten: ex.title, cau, kn, goi: media ? await Bai.pack({ ...ex, media }) : data }); location.href = 'giao-vien.html#giao-' + r.id; }
    catch (e) { s.querySelector('.lgerr').textContent = e.message; b.disabled = false; b.textContent = 'Lưu vào kho và giao bài'; }
  };
};
