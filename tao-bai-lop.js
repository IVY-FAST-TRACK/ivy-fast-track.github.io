/* Thêm cách "Giao trong lớp" vào màn hình gửi bài của trang tạo bài tập. */
'use strict';
window.LopKho = (tb, ex, data, cau) => {
  if (!Lop.bat) return;
  const s = document.createElement('section'); s.className = 'card'; s.style.marginTop = '16px';
  const gv = Lop.toi()?.vai === 'gv';
  s.innerHTML = gv ? '<h2>Giao trong lớp</h2><p>Lưu bài vào kho rồi chọn lớp. Học sinh đăng nhập là thấy, điểm tự gửi về cho thầy cô.</p><button type="button" class="b p">Lưu vào kho và giao bài</button><p class="lgerr" role="alert"></p>'
    : '<h2>Giao trong lớp</h2><p>Thầy cô <a href="giao-vien.html">đăng nhập trang giáo viên</a> rồi mở lại bài này để giao cho lớp và nhận điểm tự động.</p>';
  tb.querySelector('section.card').before(s); if (!gv) return;
  const b = s.querySelector('button');
  b.onclick = async () => {
    b.disabled = true; b.textContent = 'Đang lưu…';
    try { const r = await Lop.goi('g_luubai', { ten: ex.title, cau, goi: data }); location.href = 'giao-vien.html#giao-' + r.id; }
    catch (e) { s.querySelector('.lgerr').textContent = e.message; b.disabled = false; b.textContent = 'Lưu vào kho và giao bài'; }
  };
};
