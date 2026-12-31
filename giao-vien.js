/* Trang giáo viên: giao bài, học sinh, kết quả, tài khoản giáo viên. */
'use strict';
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], app = $('#app'), dlg = $('#dlg'), { esc, goi, ngay } = Lop;
  let D = null, BAI = [], DE = [], WK = [], kn = '', tuan = 1, fk = 'reading', ft = 1, them = false, tab = 'giao', em = '', xep = 'chuy', lop = '', chon = new Map(), moi = null, bs = null, lk = { q: '', kn: '', gv: '', tuan: '' }; // chon: bài đã đánh dấu -> tuần
  let nhacT; const nhac = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(nhacT); nhacT = setTimeout(() => t.classList.remove('on'), 3000); };
  const TEN = {}; // mã bài Cambridge -> tên bài
  const TABS = { giao: 'Bài tập', kho: 'Kho bài', tq: 'Tổng quan', hs: 'Lớp và học sinh', kq: 'Kết quả', gv: 'Giáo viên' };

  /* ---------- danh mục bài trên web ---------- */
  async function danhMuc() {
    const lay = async (f, kieu, khong) => { try { const r = await fetch('data/' + f, { cache: 'no-cache' }); return r.ok ? await r[kieu]() : khong; } catch { return khong; } };
    const [cur, rd, ls, rp, rt, lp, wp] = await Promise.all([lay('curriculum.json', 'json', { weeks: [] }), lay('reading.txt', 'text', ''), lay('listening.txt', 'text', ''), lay('reading-practice.json', 'json', []), lay('reading-tasks.json', 'json', []), lay('listening-practice.json', 'json', []), lay('writing-practice.json', 'json', [])]);
    WK = cur.weeks; DE = cur.weeks.flatMap(w => (w.questions || []).map(q => ({ w: w.n, q })));
    const ds = [], cuaBai = {};
    WK.forEach(w => ['reading', 'listening'].forEach(k => [['while', 'Pre'], ['post', 'Post'], ['extra', 'Thêm']].forEach(([g, gd]) => (w[k][g] || []).filter(Lop.laMa).forEach(x => (cuaBai[x] ||= {})[w.n] = gd))));
    rt.forEach(t => ds.push({ bai: 'k:' + t.id, ten: t.title, loai: 'Reading ' + t.phase, tuan: t.week, phu: t.book || '', link: '#k-' + t.id, kn: 'reading' }));
    rp.forEach(r => ds.push({ bai: 'r:' + r.id, ten: r.title, loai: 'Reading', tuan: r.week, phu: r.type, link: '#r-' + r.id, kn: 'reading' }));
    lp.forEach(r => ds.push({ bai: 'n:' + r.id, ten: r.title, loai: 'Listening', tuan: r.week, phu: r.type, link: '#n-' + r.id, kn: 'listening' }));
    wp.forEach(u => ds.push({ bai: 't:' + u.id, ten: `Writing Task 1, Unit ${u.unit}: ${u.title}`, loai: 'Writing', tuan: u.week, phu: u.type, link: '#t-' + u.id, kn: 'writing' }));
    for (const m of (rd + '\n' + ls).matchAll(/^@([^|]+)\|([^|]+)/gm)) TEN[m[1].trim()] = m[2].trim();
    for (const txt of [rd, ls]) {
      let x = null; const xong = () => { if (x?.n) ds.push(x); };
      for (const raw of txt.split(/\r?\n/)) {
        const f = raw.trim().replace(/^@/, '').split('|').map(s => s.trim());
        if (raw.trim()[0] === '@') { xong(); const gd = cuaBai[f[0]] || {}, tuans = Object.keys(gd).map(Number); x = { bai: 'l:' + f[0], ten: f[1], loai: 'Từ vựng', kn: f[2] === 'R' ? 'reading' : 'listening', tuans, gd, phu: Lop.nguon(f[0]), link: `#l-learn-${tuans[0] || 1}-${f[0]}`, n: 0 }; }
        else if (x && f[0] && f[2]) x.n++;
      }
      xong();
    }
    return ds.map(({ n, tuan: t, ...x }) => n ? { ...x, phu: `${x.phu} · ${n} từ` } : { ...x, tuans: t ? [t] : [] });
  }
  /* bài thầy cô tự soạn hoặc tạo từ PDF, mới lưu đứng trước */
  const kho = () => [...D.kho].sort((a, b) => b.luc.localeCompare(a.luc)).map(b => ({ bai: 'b:' + b.id, id: b.id, ten: b.ten, loai: 'Kho bài', kn: Lop.KN[b.kn] ? b.kn : 'reading', tuans: +b.tuan ? [+b.tuan] : [], phu: +b.cau ? `${b.cau} câu` : 'Tự soạn', gv: b.gv || '', luc: b.luc, link: 'bai.html#b=' + b.id }));
  const tenGv = ma => D.gv.find(t => t.ma === ma)?.ten || ma;

  const lops = () => [...new Set([...D.lop, ...D.hs.filter(h => !h.khoa).map(h => h.lop)])].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  const cuaLop = l => D.hs.filter(h => h.lop === l && !h.khoa).sort((a, b) => a.ten.split(' ').at(-1).localeCompare(b.ten.split(' ').at(-1), 'vi'));
  const nhanBai = g => g.hs ? D.hs.filter(h => !h.khoa && g.hs.split(',').includes(h.ma)) : cuaLop(g.lop);
  const diem = (ma, bai) => D.kq.find(k => k.hs === ma && k.bai === bai);
  const xong = k => k && (k.bai[0] === 'l' ? k.cao >= 100 : k.lan > 0);
  const cho = k => k.chitiet.startsWith('Chưa chấm');
  const oLop = (id, them = '') => `<select class="in" id="${id}">${them}${lops().map(l => `<option ${l === lop ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;

  async function lam(b, viec, d, khi) { // chạy một việc, khóa nút trong lúc chờ
    const cu = b?.textContent; if (b) { b.disabled = true; b.textContent = 'Đang lưu…'; }
    try { const r = await goi(viec, d); await khi?.(r); return r; }
    catch (e) { if (e.cu) return; if (e.phien) return vao(e.message); nhac(e.message); }
    finally { if (b?.isConnected) { b.disabled = false; b.textContent = cu; } }
  }
  const taiLai = async () => { D = await goi('g_tatca'); if (!lops().includes(lop)) lop = lops()[0] || ''; };
  const hoiLai = (b, chu, f) => { b.onclick = () => { if (b.dataset.chac) return f(); b.dataset.chac = 1; b.textContent = chu; }; };

  function ve() {
    $('#gvbtn').hidden = false; $('#tk').textContent = Lop.toi().ten;
    app.innerHTML = `<nav class="tabs" aria-label="Mục">${Object.entries(TABS).map(([k, n]) => `<button type="button" data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav><div id="nd"></div>`;
    $$('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; moi = null; em = ''; them = false; bs = null; chon.clear(); history.replaceState(null, '', tab === 'giao' ? '#tuan-' + tuan : '#' + tab); ve(); });
    ({ tq: veTq, giao: veGiao, kho: veKho, hs: veHs, kq: veKq, gv: veGv })[tab]($('#nd'));
  }

  /* ---------- bài theo tuần ---------- */
  function veGiao(el) {
    const all = [...kho(), ...BAI], le = all.some(b => !b.tuans.length), w = WK.find(w => w.n === tuan), trong = b => w ? b.tuans.includes(tuan) : !b.tuans.length, co = lops().length;
    el.innerHTML = `${them ? formThem() : ''}
      <div class="tuans" role="group" aria-label="Chọn tuần"><b>Tuần</b>${WK.map(x => `<button type="button" data-w="${x.n}" aria-label="Tuần ${x.n}: ${esc(x.title)}" ${x.n === tuan ? 'aria-current="true"' : ''}>${x.n}</button>`).join('')}${le ? `<button type="button" data-w="0" ${w ? '' : 'aria-current="true"'}>Chưa xếp tuần</button>` : ''}</div>
      ${Lop.oKN(k => `button type="button" data-kn="${k}"`, k => all.filter(b => b.kn === k && trong(b)).length + ' bài', kn)}
      <section class="card"><div class="dau"><h2>${w ? `Tuần ${w.n}: ${esc(w.title)}` : 'Bài chưa xếp tuần'}</h2>${them ? '' : '<button type="button" class="b p" id="mt">Thêm bài</button>'}</div>
      <label class="fl" for="gt" style="margin-top:12px">Tìm bài trong cả ${WK.length} tuần</label><input class="in" id="gt" type="search" placeholder="Tên bài hoặc nguồn, ví dụ Cam 20">
      <div id="gp"></div></section>
      ${khungGiao(true)}
      ${co ? '<div class="sec"><h2>Bài đã giao</h2><span class="muted" id="gtl"></span></div><div id="gd"></div>' : ''}`;
    const doi = () => { them = false; bs = null; veGiao(el); };
    $$('[data-w]').forEach(b => b.onclick = () => { tuan = +b.dataset.w; history.replaceState(null, '', '#tuan-' + tuan); doi(); $(`[data-w="${tuan}"]`)?.focus({ preventScroll: true }); });
    $$('[data-kn]').forEach(b => b.onclick = () => { kn = kn === b.dataset.kn ? '' : b.dataset.kn; doi(); });
    const moThem = (k, v = null) => { them = true; bs = v; fk = k; ft = tuan; veGiao(el); scrollTo(0, 0); $('#nt').focus({ preventScroll: true }); };
    if (them) noiThem(el, veGiao); else $('#mt').onclick = () => moThem(kn || 'reading');
    let nut = () => { };
    const thuTu = b => ({ Pre: 0, Post: 2, Thêm: 3 })[b.gd?.[tuan]] ?? 1;
    /* bài trong chương trình mà web chưa có, để thầy cô biết còn phải thêm gì */
    const thieu = k => {
      if (!w) return []; const ten = new Set(all.filter(b => b.bai[0] === 'b').map(b => b.ten.toLowerCase()));
      if (k === 'writing') return w.questions.map((q, i) => ({ ten: `Writing Task 2, tuần ${w.n}, đề ${i + 1}`, phu: q, de: q })).filter(x => !ten.has(x.ten.toLowerCase()));
      if (k === 'speaking') return [];
      return ['while', 'post'].flatMap(g => w[k][g].map(x => { const [t, n] = Lop.laMa(x) ? [TEN[x], Lop.nguon(x)] : x.split('|'); return { gd: g === 'while' ? 'While' : 'Post', ten: t, phu: n }; })).filter(x => !ten.has(x.ten.toLowerCase()));
    };
    const list = () => {
      const q = $('#gt').value.trim().toLowerCase(), roi = new Set(D.giao.filter(g => g.lop === lop && !g.hs).map(g => g.bai)); let T = [];
      $('#gp').innerHTML = Object.keys(Lop.KN).filter(k => !kn || k === kn).map(k => {
        const r = all.filter(b => b.kn === k && (q ? (b.ten + ' ' + b.phu).toLowerCase().includes(q) : trong(b))).sort((a, b) => q ? 0 : thuTu(a) - thuTu(b)), t = q ? [] : thieu(k), dau = T.length; T = T.concat(t.map(x => ({ ...x, k })));
        const dang = w && !q && { writing: [w.task1 && 'Task 1: ' + w.task1, w.task2 && 'Task 2: ' + w.task2].filter(Boolean).join('. '), speaking: w.speaking }[k] || (w && !q && w[k]?.type) || '';
        if (q && !r.length) return '';
        return `<h3 class="knd">${Lop.KN[k][0]} ${Lop.KN[k][1]}${dang ? `<small>${esc(dang)}</small>` : ''}</h3><div class="pick">${r.map(b => `<div class="kd"><label><input type="checkbox" value="${esc(b.bai)}" ${chon.has(b.bai) ? 'checked' : ''}><span><b>${esc(b.ten)}</b><small>${[q && b.tuans.length && 'Tuần ' + b.tuans.join(', '), !q && b.gd?.[tuan], esc(b.loai), esc(b.phu)].filter(Boolean).join(' · ')}</small></span>${roi.has(b.bai) ? '<span class="tag">Đã giao</span>' : ''}</label><div class="acts"><button type="button" class="lnk" data-xt="${esc(b.bai)}">Xem thử</button></div></div>`).join('')}
          ${t.map((x, i) => `<div class="kd chua"><div><b>${esc(x.ten)}</b><small>${[x.gd, esc(x.phu), 'chưa có trên web'].filter(Boolean).join(' · ')}</small></div><div class="acts"><button type="button" class="lnk" data-tm="${dau + i}">Thêm bài này</button></div></div>`).join('')}
          ${r.length || t.length ? '' : '<p class="muted" style="padding:12px 16px;margin:0">Chưa có bài nào.</p>'}</div>`;
      }).join('') || '<p class="muted" style="margin:14px 0 0">Không có bài nào khớp.</p>';
      $$('#gp input').forEach(i => i.onchange = () => { const b = all.find(b => b.bai === i.value); i.checked ? chon.set(i.value, b.tuans.includes(tuan) ? tuan : b.tuans[0] || 0) : chon.delete(i.value); nut(); });
      $$('#gp [data-xt]').forEach(x => x.onclick = () => xemThu(all.find(b => b.bai === x.dataset.xt), () => { list(); nut(); }));
      $$('[data-tm]').forEach(b => b.onclick = () => { const x = T[b.dataset.tm]; moThem(x.k, { ten: x.ten, de: x.de || '' }); });
    };
    $('#gt').oninput = list;
    if (!co) { list(); noiGiao(all); return; }
    const da = () => {
      const r = D.giao.filter(g => g.lop === lop).reverse(); $('#gtl').textContent = `Lớp ${lop}`;
      $('#gd').innerHTML = r.length ? `<div class="scr"><table class="tb"><thead><tr><th>Bài</th><th>Hạn</th><th>Đã làm</th><th></th></tr></thead><tbody>${r.map(g => { const n = nhanBai(g), x = n.filter(h => xong(diem(h.ma, g.bai))).length; return `<tr><td><b>${esc(g.ten)}</b><small>${+g.tuan ? `Tuần ${esc(g.tuan)} · ` : ''}${esc(g.loai)}${g.hs ? ' · riêng ' + esc(n.map(h => h.ten).join(', ')) : ''}${g.ghichu ? ' · ' + esc(g.ghichu) : ''}</small></td><td>${ngay(g.han) || 'Không'}</td><td>${x}/${n.length}</td><td><div class="acts">${g.link ? `<button type="button" class="lnk" data-xg="${esc(g.id)}">Xem thử</button>` : ''}<button type="button" class="lnk" data-go="${esc(g.id)}">Gỡ</button></div></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="empty">Lớp này chưa có bài nào.</p>';
      $$('[data-xg]').forEach(x => x.onclick = () => xemThu(D.giao.find(g => g.id === x.dataset.xg)));
      $$('[data-go]').forEach(b => hoiLai(b, 'Bấm lần nữa để gỡ', () => lam(b, 'g_go', { id: b.dataset.go }, async () => { await taiLai(); da(); list(); nhac('Đã gỡ bài. Điểm cũ vẫn được giữ.'); })));
    };
    nut = noiGiao(all, () => { list(); da(); });
    list(); da(); nut();
  }

  /* khung chọn lớp hoặc học sinh để giao, dùng chung cho Bài tập và Kho bài */
  const khungGiao = hien => lops().length ? `<section class="card" id="kg" ${hien ? '' : 'hidden'}><h2>Giao bài đã chọn</h2><p class="muted" id="gc"></p><div class="g2"><div><label class="fl" for="gl">Lớp</label>${oLop('gl')}</div><div><label class="fl" for="gai">Giao cho</label><select class="in" id="gai"><option value="">Cả lớp</option><option value="hs">Một số học sinh</option></select></div><div><label class="fl" for="gh">Hạn nộp (không bắt buộc)</label><input class="in" type="date" id="gh" min="${Lop.homNay()}"></div><div><label class="fl" for="gn">Ghi chú cho học sinh</label><input class="in" id="gn" maxlength="300" placeholder="Ví dụ: làm trước buổi 1.2"></div></div>
      <div class="hsp" id="gs" role="group" aria-label="Chọn học sinh" hidden></div>
      <div class="row l"><button type="button" class="b p" id="gg"></button><button type="button" class="b" id="gx">Bỏ chọn hết</button></div></section>`
    : '<section class="card"><h2>Chưa có lớp nào</h2><p>Thầy cô tạo lớp và thêm học sinh trước, rồi quay lại đây giao bài.</p><button type="button" class="b p" id="toihs">Tạo lớp</button></section>';
  function noiGiao(all, doi) { // doi: vẽ lại danh sách khi đổi lớp, bỏ chọn hoặc giao xong
    if (!lops().length) { $('#toihs').onclick = () => { tab = 'hs'; ve(); }; return () => { }; }
    const rieng = () => $('#gai').value === 'hs', hsChon = () => rieng() ? $$('#gs input:checked').map(i => i.value) : [];
    const nut = () => {
      const n = chon.size, m = hsChon().length, t = all.filter(b => chon.has(b.bai)).map(b => b.ten), thieu = rieng() && !m;
      $('#gc').textContent = n ? 'Đã chọn: ' + t.slice(0, 5).join('; ') + (n > 5 ? ` và ${n - 5} bài khác` : '') : 'Đánh dấu bài ở danh sách trên để giao.';
      $('#gg').disabled = !n || thieu; $('#gg').textContent = !n ? 'Chọn bài để giao' : thieu ? 'Chọn học sinh để giao' : `Giao ${n} bài cho ${m ? m + ' học sinh' : 'lớp ' + lop}`; $('#gx').hidden = !n;
    };
    const hs = () => { $('#gs').hidden = !rieng(); $('#gs').innerHTML = cuaLop(lop).map(h => `<label><input type="checkbox" value="${esc(h.ma)}">${esc(h.ten)}</label>`).join('') || '<p class="muted" style="padding:10px 14px;margin:0">Lớp này chưa có học sinh.</p>'; $$('#gs input').forEach(i => i.onchange = nut); };
    $('#gl').onchange = e => { lop = e.target.value; hs(); doi(); nut(); };
    $('#gai').onchange = () => { hs(); nut(); };
    $('#gx').onclick = () => { chon.clear(); doi(); nut(); };
    $('#gg').onclick = e => lam(e.target, 'g_giao', { lop, hs: hsChon(), han: $('#gh').value, ghichu: $('#gn').value, bai: all.filter(b => chon.has(b.bai)).map(({ bai, ten, loai, link, kn }) => { const t = chon.get(bai); return { bai, ten, loai: bai[0] === 'b' ? Lop.KN[kn][1] : loai, link: t ? link.replace(/^#l-learn-\d+-/, `#l-learn-${t}-`) : link, kn, tuan: t }; }) }, async r => {
      await taiLai(); chon.clear(); ve(); nhac(r.moi ? `Đã giao ${r.moi} bài${r.sua ? `, cập nhật hạn ${r.sua} bài` : ''}` : `Đã cập nhật hạn ${r.sua} bài`);
    });
    hs(); return nut;
  }

  /* ---------- xem thử: mở đúng trang học sinh sẽ thấy, ngay trên trang này ---------- */
  function xemThu(b, sau) { // sau: có thì hiện nút chọn bài để giao
    const x = document.createElement('dialog'), co = sau && lops().length && !chon.has(b.bai); x.id = 'xt';
    x.innerHTML = `<div class="xth"><div><b>${esc(b.ten)}</b><small>Học sinh thấy bài như thế này. Thầy cô làm thử được, điểm không được lưu.</small></div><div class="row l" style="margin:0">${co ? '<button type="button" class="b p" id="xc">Chọn để giao</button>' : ''}<button type="button" class="b" id="xd">Đóng</button></div></div><iframe title="Xem thử bài" src="${esc(b.link[0] === '#' ? './' + b.link : b.link)}" allowfullscreen></iframe>`;
    document.body.append(x); x.onclose = () => x.remove(); x.showModal(); x.querySelector('#xd').onclick = () => x.close();
    if (co) x.querySelector('#xc').onclick = () => { chon.set(b.bai, b.tuans.includes(tuan) ? tuan : b.tuans[0] || 0); x.close(); sau(); $('#kg').hidden = false; $('#kg').scrollIntoView({ block: 'center' }); };
  }

  /* ---------- kho bài ---------- */
  function veKho(el) {
    const all = kho(), gvs = [...new Set(all.map(b => b.gv))].filter(Boolean);
    const dang = b => { const l = new Set(), h = new Set(); D.giao.forEach(g => { if (g.bai === b.bai) g.hs ? nhanBai(g).forEach(x => h.add(x.ten)) : l.add(g.lop); }); return [...l].map(x => 'lớp ' + x).concat(h.size > 3 ? h.size + ' học sinh' : [...h]).join(', '); };
    el.innerHTML = `${them ? formThem() : ''}
      <section class="card"><div class="dau"><h2>Kho bài</h2>${them ? '' : '<div class="row l" style="margin:0"><a class="b" href="tao-bai.html">Tạo bài từ PDF</a><button type="button" class="b p" id="mt">Soạn bài mới</button></div>'}</div>
      <p class="muted" style="margin:6px 0 0">Bài thầy cô tạo được lưu ở đây, mọi giáo viên đều dùng được. Lưu vào kho thì học sinh chưa thấy, giao rồi các em mới thấy.</p>
      ${all.length ? `<div class="g2" style="margin-top:14px"><div><label class="fl" for="kt">Tìm bài</label><input class="in" id="kt" type="search" value="${esc(lk.q)}"></div><div><label class="fl" for="kk">Kĩ năng</label><select class="in" id="kk"><option value="">Tất cả</option>${Object.entries(Lop.KN).map(([k, x]) => `<option value="${k}" ${k === lk.kn ? 'selected' : ''}>${x[1]} (${all.filter(b => b.kn === k).length})</option>`).join('')}</select></div><div><label class="fl" for="kw">Tuần</label><select class="in" id="kw"><option value="">Tất cả</option>${[...new Set(all.map(b => b.tuans[0] || 0))].sort((a, b) => a - b).map(t => `<option value="${t}" ${String(t) === lk.tuan ? 'selected' : ''}>${t ? 'Tuần ' + t : 'Chưa xếp tuần'}</option>`).join('')}</select></div>${gvs.length > 1 ? `<div><label class="fl" for="kv">Người tạo</label><select class="in" id="kv"><option value="">Tất cả</option>${gvs.map(m => `<option value="${esc(m)}" ${m === lk.gv ? 'selected' : ''}>${esc(tenGv(m))}</option>`).join('')}</select></div>` : ''}</div>
      <div class="pick kho" id="gp"></div>` : '<p style="margin:14px 0 0"><b>Kho chưa có bài nào.</b> Thầy cô bấm “Soạn bài mới” hoặc “Tạo bài từ PDF”.</p>'}</section>
      ${all.length ? khungGiao(true) : ''}`;
    if (them) noiThem(el, veKho); else $('#mt').onclick = () => { them = true; bs = null; fk = lk.kn || fk; ft = +lk.tuan || ft; veKho(el); $('#nt').focus(); };
    if (!all.length) return;
    let nut = () => { };
    const list = () => {
      const q = lk.q.trim().toLowerCase(), r = all.filter(b => (!q || b.ten.toLowerCase().includes(q)) && (!lk.kn || b.kn === lk.kn) && (!lk.gv || b.gv === lk.gv) && (lk.tuan === '' || String(b.tuans[0] || 0) === lk.tuan));
      $('#gp').innerHTML = r.map(b => { const d = dang(b); return `<div class="kd"><label><input type="checkbox" value="${esc(b.bai)}" ${chon.has(b.bai) ? 'checked' : ''}><span><b>${esc(b.ten)}</b><small>${[b.tuans[0] ? 'Tuần ' + b.tuans[0] : 'Chưa xếp tuần', Lop.KN[b.kn][1], esc(b.phu), b.gv && esc(tenGv(b.gv)), new Date(b.luc).toLocaleDateString('vi-VN')].filter(Boolean).join(' · ')}</small>${d ? `<small class="dg">Đang giao: ${esc(d)}</small>` : ''}</span></label><div class="acts"><button type="button" class="lnk" data-xt="${esc(b.bai)}">Xem thử</button><button type="button" class="lnk" data-sb="${esc(b.id)}">Sửa</button><button type="button" class="lnk" data-xb="${esc(b.id)}">Xóa</button></div></div>`; }).join('') || '<p class="muted" style="padding:16px;margin:0">Không có bài nào khớp.</p>';
      $$('#gp input').forEach(i => i.onchange = () => { i.checked ? chon.set(i.value, all.find(b => b.bai === i.value).tuans[0] || 0) : chon.delete(i.value); nut(); });
      $$('#gp [data-xt]').forEach(x => x.onclick = () => xemThu(all.find(b => b.bai === x.dataset.xt), () => { list(); nut(); }));
      $$('[data-sb]').forEach(b => b.onclick = () => lam(b, 'bai', { id: b.dataset.sb }, r => suaBai(el, all.find(x => x.id === b.dataset.sb), r.goi)));
      $$('[data-xb]').forEach(b => hoiLai(b, 'Bấm lần nữa để xóa', () => lam(b, 'g_xoabai', { id: b.dataset.xb }, async () => { chon.delete('b:' + b.dataset.xb); await taiLai(); veKho(el); nhac('Đã xóa bài khỏi kho'); })));
    };
    $('#kt').oninput = e => { lk.q = e.target.value; list(); }; $('#kk').onchange = e => { lk.kn = e.target.value; list(); }; $('#kw').onchange = e => { lk.tuan = e.target.value; list(); }; if ($('#kv')) $('#kv').onchange = e => { lk.gv = e.target.value; list(); };
    nut = noiGiao(all, list); list(); nut();
  }
  /* bài tự soạn thì sửa ngay tại đây, bài từ PDF thì mở trang tạo bài */
  async function suaBai(el, b, goi) {
    const ex = await Bai.unpack(goi), g = ex.parts[0]?.groups[0];
    if (g?.kind !== 'viet') { location.href = 'tao-bai.html#sua-' + b.id; return; }
    them = true; fk = b.kn; ft = b.tuans[0] || 0; bs = { id: b.id, ten: ex.title, de: g.questions[0].q, media: ex.media || '' }; veKho(el); scrollTo(0, 0); $('#nt').focus({ preventScroll: true });
  }

  /* ---------- thêm bài mới ---------- */
  function formThem() { // bs: bài đang sửa hoặc nội dung đang gõ dở
    const v = bs || {}, dg = v.id && D.giao.some(g => g.bai === 'b:' + v.id);
    return `<section class="card" id="them"><div class="dau"><h2>${v.id ? 'Sửa bài' : 'Thêm bài'}</h2><button type="button" class="lnk" id="nx">Đóng</button></div>
      ${dg ? '<p style="margin:8px 0 0">Bài này đang được giao. Lưu xong, học sinh thấy ngay bản mới. Điểm và bài đã nộp vẫn được giữ.</p>' : ''}
      ${!v.id && (fk === 'reading' || fk === 'listening') ? `<p style="margin:8px 0 16px"><b>Có sẵn file PDF?</b> <a class="lnk" href="tao-bai.html#${fk}-${ft}">Tạo bài từ PDF</a>, web tách câu hỏi và tự chấm điểm.</p><h3 style="margin-bottom:12px">Hoặc tự soạn, học sinh trả lời bằng chữ</h3>` : ''}
      <form id="nf" style="margin-top:14px"><div class="g2"><div><label class="fl" for="nw">Tuần</label><select class="in" id="nw">${Lop.oTuan(ft)}</select></div><div><label class="fl" for="nkn">Kĩ năng</label><select class="in" id="nkn">${Object.entries(Lop.KN).map(([x, y]) => `<option value="${x}" ${x === fk ? 'selected' : ''}>${y[1]}</option>`).join('')}</select></div></div><label class="fl" for="nt">Tên bài</label><input class="in" id="nt" required maxlength="150" value="${esc(v.ten)}">
      ${fk === 'writing' && DE.length && !v.id ? `<label class="fl" for="nk" style="margin-top:14px">Lấy đề Task 2 có sẵn (không bắt buộc)</label><select class="in" id="nk"><option value="">Tự nhập đề</option>${DE.map((d, i) => `<option value="${i}">Tuần ${d.w}: ${esc(d.q.slice(0, 90))}</option>`).join('')}</select>` : ''}
      <label class="fl" for="nd2" style="margin-top:14px">${{ writing: 'Đề bài', speaking: 'Câu hỏi Speaking' }[fk] || 'Nội dung và câu hỏi'}</label><textarea class="in" id="nd2" required maxlength="20000" rows="7">${esc(v.de)}</textarea>
      <label class="fl" for="nl" style="margin-top:14px">${fk === 'listening' ? 'Link file nghe' : 'Link kèm theo'} (Google Drive, YouTube hoặc link khác, không bắt buộc)</label><input class="in" id="nl" inputmode="url" placeholder="https://…" value="${esc(v.media)}">
      <p class="lgerr" role="alert" id="ne"></p><div class="row l"><button class="b p" id="nb">${v.id ? 'Lưu thay đổi' : 'Lưu vào kho'}</button><button type="button" class="b" id="nxt">Xem thử</button><button type="button" class="b" id="ng">Lưu và giao bài</button></div></form></section>`;
  }
  function noiThem(el, veLai) {
    const doc = () => ({ ...bs, ten: $('#nt').value, de: $('#nd2').value, media: $('#nl').value });
    $('#nx').onclick = () => { them = false; bs = null; veLai(el); };
    $('#nw').onchange = e => { ft = +e.target.value; };
    $('#nkn').onchange = e => { bs = doc(); fk = e.target.value; veLai(el); $('#nkn').focus(); };
    if ($('#nk')) $('#nk').onchange = e => { const d = DE[e.target.value]; if (!d) return; $('#nd2').value = d.q; if (!$('#nt').value) $('#nt').value = `Writing Task 2, tuần ${d.w}`; };
    const dongGoi = async () => { // null nếu chưa điền đủ
      if (!$('#nf').reportValidity()) return null;
      const d = doc(), ten = d.ten.trim(), de = d.de.trim(), media = d.media.trim(); if (media && !/^https:\/\/\S+$/.test(media)) { $('#ne').textContent = 'Link cần bắt đầu bằng https://'; return null; } $('#ne').textContent = '';
      const instr = fk === 'speaking' ? 'Em ghi âm phần nói, tải lên Google Drive rồi dán link vào ô dưới. Em cũng có thể viết ý chính của câu trả lời.' : '';
      return { d, ten, goi: await Bai.pack({ title: ten, media, parts: [{ title: '', text: '', groups: [{ kind: 'viet', instr, options: [], text: '', questions: [{ n: 1, q: de, a: '' }] }] }] }) };
    };
    $('#nxt').onclick = async () => { const g = await dongGoi(); if (g) xemThu({ ten: g.ten, link: 'bai.html#x=' + g.goi }); };
    const luu = async (nut, giao) => {
      const g = await dongGoi(); if (!g) return; const { d, ten, goi } = g;
      lam(nut, d.id ? 'g_suabai' : 'g_luubai', { id: d.id, ten, cau: 0, kn: fk, tuan: ft, goi }, async r => {
        await taiLai(); them = false; bs = null; tab = 'kho'; lk = { q: '', kn: '', gv: '', tuan: '' }; chon.clear(); if (giao) chon.set('b:' + r.id, ft); history.replaceState(null, '', '#kho'); ve();
        if (giao) $('#kg')?.scrollIntoView({ block: 'center' }); else scrollTo(0, 0); nhac(giao ? 'Đã lưu và chọn sẵn bài này. Thầy cô chọn lớp rồi giao.' : d.id ? 'Đã lưu thay đổi' : 'Đã lưu vào kho bài');
      });
    };
    $('#nf').onsubmit = e => { e.preventDefault(); luu($('#nb'), false); }; $('#ng').onclick = () => luu($('#ng'), true);
  }

  /* ---------- lớp và học sinh ---------- */
  function veHs(el) {
    el.innerHTML = `${moi ? `<section class="card" id="moi"><h2>Tài khoản mới</h2><p>Mật khẩu chỉ hiện lần này. Thầy cô sao chép rồi gửi cho từng em trước khi rời trang.</p><div class="scr"><table class="tb"><thead><tr><th>Họ tên</th><th>Lớp</th><th>Tên đăng nhập</th><th>Mật khẩu</th></tr></thead><tbody>${moi.map(h => `<tr><td>${esc(h.ten)}</td><td>${esc(h.lop)}</td><td class="mk">${esc(h.ma)}</td><td class="mk">${esc(h.mk)}</td></tr>`).join('')}</tbody></table></div><div class="row l"><button type="button" class="b p" id="cp">Sao chép danh sách</button></div></section>` : ''}
      <section class="card"><h2>Tạo lớp</h2><form id="lf2" class="dk" style="margin:14px 0 0"><div><label class="fl" for="ln">Tên lớp</label><input class="in" id="ln" required maxlength="30" placeholder="Ví dụ: FT01"></div><button class="b p" id="lb">Tạo lớp</button></form></section>
      ${lops().length ? `<section class="card"><h2>Thêm học sinh</h2><p class="muted">Web tạo tên đăng nhập từ họ tên. Thầy cô đặt mật khẩu, học sinh không tự đổi được.</p><form id="tf"><div class="g2"><div><label class="fl" for="tl">Lớp</label>${oLop('tl')}</div><div><label class="fl" for="tm">Mật khẩu chung (ít nhất 6 ký tự)</label><input class="in" id="tm" maxlength="100" autocomplete="off" autocapitalize="off" spellcheck="false"></div></div><label class="fl" for="td">Họ tên, mỗi dòng một em</label><textarea class="in" id="td" required placeholder="Nguyễn Văn An&#10;Trần Thu Hà, matkhaurieng"></textarea><p class="muted" style="margin:6px 0 0">Muốn mật khẩu riêng cho em nào, thầy cô viết thêm dấu phẩy và mật khẩu sau tên. Dùng chung mật khẩu thì các em có thể vào nhầm tài khoản của nhau.</p><p class="lgerr" role="alert" id="te"></p><div class="row l"><button class="b p" id="tb">Tạo tài khoản</button></div></form></section>` : ''}
      ${lops().map(l => `<div class="sec"><h2>Lớp ${esc(l)}</h2><span class="muted">${cuaLop(l).length} học sinh</span>${D.hs.some(h => h.lop === l) ? '' : `<button type="button" class="lnk" data-xl="${esc(l)}">Xóa lớp</button>`}</div><div class="scr" ${cuaLop(l).length ? '' : 'hidden'}><table class="tb"><tbody>${cuaLop(l).map(h => `<tr><td><b>${esc(h.ten)}</b><small>${esc(h.ma)}</small></td><td><div class="acts"><button type="button" class="lnk" data-mk="${esc(h.ma)}">Đổi mật khẩu</button><button type="button" class="lnk" data-lop="${esc(h.ma)}">Chuyển lớp</button><button type="button" class="lnk" data-khoa="${esc(h.ma)}">Khóa</button></div></td></tr>`).join('')}</tbody></table></div>`).join('')}
      ${D.hs.some(h => h.khoa) ? `<div class="sec"><h2>Đã khóa</h2></div><div class="scr"><table class="tb"><tbody>${D.hs.filter(h => h.khoa).map(h => `<tr><td><b>${esc(h.ten)}</b><small>Lớp ${esc(h.lop)}</small></td><td><button type="button" class="lnk" data-mo="${esc(h.ma)}">Mở lại</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;
    const tim = ma => D.hs.find(h => h.ma === ma), sau = async m => { await taiLai(); veHs(el); nhac(m); };
    if (moi) $('#cp').onclick = async () => { const t = moi.map(h => `${h.ten} (${h.lop})\nLink: ${new URL('./', document.baseURI).href}\nTên đăng nhập: ${h.ma}\nMật khẩu: ${h.mk}`).join('\n\n'); try { await navigator.clipboard.writeText(t); nhac('Đã sao chép'); } catch { nhac('Trình duyệt không cho sao chép. Thầy cô chọn bảng rồi chép tay.'); } };
    $('#lf2').onsubmit = e => { e.preventDefault(); lam($('#lb'), 'g_taolop', { lop: $('#ln').value }, async r => { lop = r.lop; await sau('Đã tạo lớp ' + r.lop); }); };
    $$('[data-xl]').forEach(b => hoiLai(b, 'Bấm lần nữa để xóa', () => lam(b, 'g_xoalop', { lop: b.dataset.xl }, () => sau('Đã xóa lớp'))));
    if ($('#tf')) $('#tf').onsubmit = e => {
      e.preventDefault(); const chung = $('#tm').value.trim(), ds = $('#td').value.split('\n').map(s => s.trim()).filter(Boolean).map(s => { const i = s.indexOf(','); return i < 0 ? { ten: s, mk: chung } : { ten: s.slice(0, i).trim(), mk: s.slice(i + 1).trim() || chung }; });
      const thieu = ds.filter(x => x.mk.length < 6).map(x => x.ten); if (thieu.length) { $('#te').textContent = 'Mật khẩu cần ít nhất 6 ký tự: ' + thieu.join(', '); return; } $('#te').textContent = '';
      lam($('#tb'), 'g_themhs', { lop: $('#tl').value, ds }, async r => { moi = r.ds; lop = r.ds[0].lop; await sau(`Đã tạo ${r.ds.length} tài khoản`); scrollTo(0, 0); });
    };
    $$('[data-mk]').forEach(b => b.onclick = () => {
      const h = tim(b.dataset.mk); dlg.innerHTML = `<form id="cm"><h2>Đổi mật khẩu cho ${esc(h.ten)}</h2><label class="fl" for="cmn" style="margin-top:12px">Mật khẩu mới (ít nhất 6 ký tự)</label><input class="in" id="cmn" required minlength="6" maxlength="100" autocomplete="off" autocapitalize="off" spellcheck="false"><p class="muted">Em sẽ phải đăng nhập lại bằng mật khẩu này.</p><div class="row"><button type="button" class="b" id="cmx">Hủy</button><button class="b p" id="cmb">Lưu mật khẩu</button></div></form>`;
      dlg.showModal(); $('#cmx').onclick = () => dlg.close(); $('#cm').onsubmit = e => { e.preventDefault(); const mk = $('#cmn').value.trim(); lam($('#cmb'), 'g_suahs', { ma: h.ma, mk }, async () => { dlg.close(); moi = [{ ...h, mk }]; await sau('Đã đổi mật khẩu'); scrollTo(0, 0); }); };
    });
    $$('[data-khoa]').forEach(b => hoiLai(b, 'Bấm lần nữa để khóa', () => lam(b, 'g_suahs', { ma: b.dataset.khoa, khoa: true }, () => sau('Đã khóa. Em này không đăng nhập được nữa.'))));
    $$('[data-mo]').forEach(b => b.onclick = () => lam(b, 'g_suahs', { ma: b.dataset.mo, khoa: false }, () => sau('Đã mở lại tài khoản')));
    $$('[data-lop]').forEach(b => b.onclick = () => {
      const h = tim(b.dataset.lop); dlg.innerHTML = `<form id="cl"><h2>Chuyển lớp cho ${esc(h.ten)}</h2><label class="fl" for="cln" style="margin-top:12px">Lớp mới</label>${oLop('cln')}<p class="muted">Em sẽ thấy bài của lớp mới. Điểm cũ vẫn được giữ.</p><div class="row"><button type="button" class="b" id="clx">Hủy</button><button class="b p" id="clb">Chuyển lớp</button></div></form>`;
      dlg.showModal(); $('#clx').onclick = () => dlg.close(); $('#cl').onsubmit = e => { e.preventDefault(); lam($('#clb'), 'g_suahs', { ma: h.ma, lop: $('#cln').value }, async () => { dlg.close(); await sau('Đã chuyển lớp'); }); };
    });
  }

  /* ---------- tổng quan: tiến độ lớp và từng em ---------- */
  /* từ vựng và Writing gửi về phần trăm hoàn thành, không phải điểm làm bài, nên không tính vào điểm trung bình */
  const coDiem = k => xong(k) && !'lt'.includes(k.bai[0]) && !cho(k);
  const tb = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  const pt = v => v === null ? '–' : v + '%';
  const soNgay = luc => { const d = x => { x = new Date(x); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); }; return Math.round((d(Date.now()) - d(luc)) / 864e5); };
  const khiNao = luc => { if (!luc) return 'Chưa làm bài nào'; const n = soNgay(luc); return n <= 0 ? 'Hôm nay' : n === 1 ? 'Hôm qua' : n + ' ngày trước'; };
  function tienDo(h) {
    const gop = {}, nay = Lop.homNay();
    D.giao.forEach(g => { if (g.hs ? !g.hs.split(',').includes(h.ma) : g.lop !== h.lop) return; const c = gop[g.bai]; if (!c || (g.han && (!c.han || g.han > c.han))) gop[g.bai] = g; });
    const ds = Object.values(gop).map(g => { const k = diem(h.ma, g.bai), x = !!xong(k); return { g, k, x, tre: !x && !!g.han && g.han < nay }; });
    const da = ds.filter(d => d.x).length, tre = ds.filter(d => d.tre).length, dtb = tb(ds.filter(d => d.k && coDiem(d.k)).map(d => d.k.cao));
    const luc = D.kq.filter(k => k.hs === h.ma).map(k => k.luc).sort().at(-1) || '';
    const vi = [tre && `${tre} bài quá hạn`, dtb !== null && dtb < 50 && `điểm trung bình ${dtb}%`, ds.length > da && luc && soNgay(luc) >= 7 && `${soNgay(luc)} ngày chưa làm bài`].filter(Boolean);
    return { h, ds, da, tre, dtb, luc, vi, tl: ds.length ? Math.round(da / ds.length * 100) : null };
  }
  const thanh = (n, m) => `<span class="th"><i style="width:${m ? n / m * 100 : 0}%"></i></span><span class="so">${n}/${m}</span>`;
  const o = (so, ten, phu) => `<div class="o"><b>${so}</b><span>${ten}</span><small>${phu}</small></div>`;

  function veTq(el) {
    if (!lops().length) { el.innerHTML = '<div class="card"><h2>Chưa có học sinh</h2><p>Thêm lớp và giao bài xong, tiến độ của lớp sẽ hiện ở đây.</p><button type="button" class="b p" id="toihs">Thêm học sinh</button></div>'; $('#toihs').onclick = () => { tab = 'hs'; ve(); }; return; }
    const h = em && D.hs.find(x => x.ma === em && !x.khoa); if (h) return veEm(el, h);
    const T = cuaLop(lop).map(tienDo), trong = !T.length, giao = T.reduce((s, t) => s + t.ds.length, 0), da = T.reduce((s, t) => s + t.da, 0), tre = T.reduce((s, t) => s + t.tre, 0);
    const cy = T.filter(t => t.vi.length).sort((a, b) => b.tre - a.tre || (a.dtb ?? 101) - (b.dtb ?? 101)), dtb = tb(T.flatMap(t => t.ds.filter(d => d.k && coDiem(d.k)).map(d => d.k.cao)));
    const tuan = T.filter(t => t.luc && soNgay(t.luc) < 7).length;
    const bai = {}; T.forEach(t => t.ds.forEach(d => { const b = bai[d.g.bai] ||= { g: d.g, n: 0, da: 0, tre: 0, diem: [] }; b.n++; b.da += d.x; b.tre += d.tre; if (d.k && coDiem(d.k)) b.diem.push(d.k.cao); }));
    const B = Object.values(bai).sort((a, b) => b.g.luc.localeCompare(a.g.luc));
    el.innerHTML = `<div class="dk"><div><label class="fl" for="ql">Lớp</label>${oLop('ql')}</div><button type="button" class="b" id="qr">Cập nhật</button></div>
      ${giao ? `<div class="os">${o(Math.round(da / giao * 100) + '%', 'Đã hoàn thành', `${da}/${giao} lượt bài được giao`)}${o(pt(dtb), 'Điểm trung bình', 'Không tính từ vựng và Writing')}${o(tre, 'Lượt bài quá hạn', tre ? `${T.filter(t => t.tre).length} em chưa nộp đủ` : 'Cả lớp nộp đủ bài đến hạn')}${o(`${tuan}/${T.length}`, 'Em có học trong 7 ngày', 'Tính theo lần làm bài gần nhất')}</div>
      <section class="card"><h2>Cần chú ý</h2>${cy.length ? `<ul class="cy">${cy.map(t => `<li><button type="button" class="lnk" data-em="${esc(t.h.ma)}">${esc(t.h.ten)}</button><span>${esc(t.vi.join(', '))}</span></li>`).join('')}</ul>` : '<p class="muted" style="margin:6px 0 0">Không em nào quá hạn, điểm thấp hay bỏ học quá 7 ngày.</p>'}</section>
      <div class="sec dkh"><h2>Tiến độ từng em</h2><label class="xep">Xếp theo <select class="in" id="qx">${Object.entries({ chuy: 'Cần chú ý trước', ten: 'Tên', tl: 'Hoàn thành nhiều nhất', dtb: 'Điểm cao nhất' }).map(([k, n]) => `<option value="${k}" ${k === xep ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><div class="scr"><table class="tb td"><thead><tr><th>Học sinh</th><th>Đã làm</th><th class="n">Điểm TB</th><th class="n">Quá hạn</th><th>Làm bài gần nhất</th></tr></thead><tbody id="qt"></tbody></table></div>
      <div class="sec"><h2>Tiến độ theo bài</h2></div><div class="scr"><table class="tb td"><thead><tr><th>Bài</th><th>Số em đã làm</th><th class="n">Điểm TB</th><th class="n">Quá hạn</th><th>Hạn nộp</th></tr></thead><tbody>${B.map(b => `<tr><td><b>${esc(b.g.ten)}</b><small>${esc(b.g.loai)}</small></td><td data-l="Đã làm"><div class="tl">${thanh(b.da, b.n)}</div></td><td class="n" data-l="Điểm TB">${pt(tb(b.diem))}</td><td class="n" data-l="Quá hạn">${b.tre ? `<b class="qh">${b.tre} em</b>` : '0'}</td><td data-l="Hạn nộp">${ngay(b.g.han) || 'Không'}</td></tr>`).join('')}</tbody></table></div>` : trong ? '<div class="card"><h2>Lớp này chưa có học sinh</h2><p>Thêm học sinh xong, tiến độ của lớp sẽ hiện ở đây.</p><button type="button" class="b p" id="tg">Thêm học sinh</button></div>' : '<div class="card"><h2>Lớp này chưa được giao bài</h2><p>Giao bài xong, tiến độ của lớp sẽ hiện ở đây.</p><button type="button" class="b p" id="tg">Giao bài</button></div>'}`;
    const mo = () => $$('[data-em]').forEach(b => b.onclick = () => { em = b.dataset.em; veTq(el); scrollTo(0, 0); });
    const hang = () => {
      const S = { chuy: (a, b) => !!b.vi.length - !!a.vi.length || b.tre - a.tre || (a.dtb ?? 101) - (b.dtb ?? 101), ten: () => 0, tl: (a, b) => (b.tl ?? -1) - (a.tl ?? -1), dtb: (a, b) => (b.dtb ?? -1) - (a.dtb ?? -1) }[xep];
      $('#qt').innerHTML = [...T].sort(S).map(t => `<tr><td><button type="button" class="lnk" data-em="${esc(t.h.ma)}">${esc(t.h.ten)}</button></td><td data-l="Đã làm"><div class="tl">${thanh(t.da, t.ds.length)}</div></td><td class="n" data-l="Điểm TB">${pt(t.dtb)}</td><td class="n" data-l="Quá hạn">${t.tre ? `<b class="qh">${t.tre} bài</b>` : '0'}</td><td data-l="Gần nhất">${khiNao(t.luc)}</td></tr>`).join(''); mo();
    };
    $('#ql').onchange = e => { lop = e.target.value; veTq(el); };
    $('#qr').onclick = e => lam(e.target, 'g_tatca', {}, r => { D = r; veTq(el); nhac('Đã cập nhật'); });
    if (giao) { $('#qx').onchange = e => { xep = e.target.value; hang(); }; hang(); } else $('#tg').onclick = () => { tab = trong ? 'hs' : 'giao'; ve(); };
  }

  function veEm(el, h) {
    const t = tienDo(h), loai = {};
    t.ds.forEach(d => { const l = loai[d.g.loai] ||= { n: 0, da: 0, diem: [] }; l.n++; l.da += d.x; if (d.k && coDiem(d.k)) l.diem.push(d.k.cao); });
    const thu = d => d.tre ? 0 : !d.x ? 1 : 2, ds = [...t.ds].sort((a, b) => thu(a) - thu(b) || (a.g.han || '9999').localeCompare(b.g.han || '9999'));
    const tt = d => d.x ? (cho(d.k) ? 'Đã nộp, chờ chữa' : 'Đã làm') : d.tre ? '<b class="qh">Quá hạn</b>' : d.k ? 'Đang làm' : 'Chưa làm';
    el.innerHTML = `<button type="button" class="lnk" id="ev">← Cả lớp ${esc(h.lop)}</button><div class="sec" style="margin-top:12px"><h1>${esc(h.ten)}</h1><span class="muted">Lớp ${esc(h.lop)} · ${esc(h.ma)}</span></div>
      <div class="os">${o(pt(t.tl), 'Đã hoàn thành', `${t.da}/${t.ds.length} bài được giao`)}${o(pt(t.dtb), 'Điểm trung bình', 'Không tính từ vựng và Writing')}${o(t.tre, 'Bài quá hạn', t.tre ? 'Chưa nộp' : 'Không có')}${o(khiNao(t.luc), 'Làm bài gần nhất', t.luc ? new Date(t.luc).toLocaleDateString('vi-VN') : 'Chưa có dữ liệu')}</div>
      ${t.ds.length ? `<section class="card"><h2>Theo loại bài</h2><div class="kn">${Object.entries(loai).map(([n, l]) => `<div><b>${esc(n)}</b><div class="tl">${thanh(l.da, l.n)}</div><span class="muted">${l.diem.length ? 'Điểm TB ' + tb(l.diem) + '%' : ''}</span></div>`).join('')}</div></section>
      <div class="sec"><h2>Các bài được giao</h2><span class="muted">Bấm vào điểm để xem bài làm</span></div><div class="scr"><table class="tb td"><thead><tr><th>Bài</th><th>Tình trạng</th><th class="n">Cao nhất</th><th class="n">Số lần nộp</th><th>Hạn nộp</th></tr></thead><tbody>${ds.map(d => `<tr><td><b>${esc(d.g.ten)}</b><small>${esc(d.g.loai)}</small></td><td data-l="Tình trạng">${tt(d)}</td><td class="n" data-l="Cao nhất">${d.k ? `<button type="button" class="sc ${d.k.cao < 50 && !cho(d.k) ? 'lo' : ''}" data-h="${esc(h.ma)}" data-b="${esc(d.g.bai)}">${cho(d.k) ? 'Đã nộp' : d.k.cao + '%'}</button>` : '–'}</td><td class="n" data-l="Số lần nộp">${d.g.bai[0] === 'l' ? '–' : d.k?.lan || 0}</td><td data-l="Hạn nộp">${ngay(d.g.han) || 'Không'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Em này chưa được giao bài nào.</p>'}`;
    $('#ev').onclick = () => { em = ''; veTq(el); };
    $$('.sc').forEach(b => b.onclick = () => chiTiet(b.dataset.h, b.dataset.b));
  }

  function chiTiet(ma, bai) {
    const k = diem(ma, bai), h = D.hs.find(x => x.ma === ma), g = D.giao.find(x => x.bai === bai);
    dlg.innerHTML = `<h2>${esc(h.ten)}</h2><p class="muted" style="margin:4px 0 12px">${esc(g.ten)}</p><p style="margin:0">${cho(k) ? 'Bài này chưa có đáp án nên web không chấm' : `Cao nhất ${k.cao}%, lần gần nhất ${k.gan}%`}${k.lan ? `, đã nộp ${k.lan} lần` : ''}.<br>Cập nhật ${new Date(k.luc).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</p>${k.chitiet ? `<div class="ct">${esc(k.chitiet.split(' | ').join('\n'))}</div>` : ''}<div class="row"><button type="button" class="b p" id="dx">Đóng</button></div>`;
    dlg.showModal(); $('#dx').onclick = () => dlg.close();
  }

  /* ---------- kết quả ---------- */
  function veKq(el) {
    if (!lops().length) { el.innerHTML = '<p class="empty">Chưa có lớp nào. Thầy cô tạo lớp ở mục Lớp và học sinh.</p>'; return; }
    const hs = cuaLop(lop), ma = new Set(hs.map(h => h.ma)), cot = [], co = new Set();
    D.giao.filter(g => g.hs ? g.hs.split(',').some(x => ma.has(x)) : g.lop === lop).reverse().forEach(g => { if (!co.has(g.bai)) { co.add(g.bai); cot.push(g); } });
    const duoc = (h, bai) => D.giao.some(g => g.bai === bai && (g.hs ? g.hs.split(',').includes(h.ma) : g.lop === h.lop));
    el.innerHTML = `<div class="g2" style="align-items:end"><div><label class="fl" for="kl">Lớp</label>${oLop('kl')}</div><div class="row l" style="margin:0"><button type="button" class="b" id="kr">Cập nhật điểm</button><a class="b" href="${esc(D.sheet)}" target="_blank" rel="noopener">Mở Google Sheet</a></div></div>
      ${cot.length ? `<div class="scr"><table class="tb kq"><thead><tr><th>Học sinh</th>${cot.map(g => `<th>${esc(g.ten)}<small>${g.han ? 'Hạn ' + ngay(g.han) : esc(g.loai)}</small></th>`).join('')}</tr></thead><tbody>${hs.map(h => `<tr><td><b>${esc(h.ten)}</b></td>${cot.map(g => { const k = diem(h.ma, g.bai); return `<td class="n">${k ? `<button type="button" class="sc ${k.cao < 50 && !cho(k) ? 'lo' : ''}" data-h="${esc(h.ma)}" data-b="${esc(g.bai)}">${cho(k) ? 'Đã nộp' : k.cao + '%'}</button>` : `<span class="muted">${duoc(h, g.bai) ? 'Chưa làm' : ''}</span>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="muted" style="margin-top:10px">Điểm hiện là điểm cao nhất. Bấm vào điểm để xem số lần làm và bài làm.</p>` : '<p class="empty">Lớp này chưa được giao bài nào.</p>'}`;
    $('#kl').onchange = e => { lop = e.target.value; veKq(el); };
    $('#kr').onclick = e => lam(e.target, 'g_tatca', {}, r => { D = r; veKq(el); nhac('Đã cập nhật'); });
    $$('.sc').forEach(b => b.onclick = () => chiTiet(b.dataset.h, b.dataset.b));
  }

  /* ---------- giáo viên ---------- */
  function veGv(el) {
    el.innerHTML = `<section class="card"><h2>Tài khoản giáo viên</h2><p class="muted">Mọi giáo viên đều thấy tất cả các lớp.</p><div class="scr"><table class="tb"><tbody>${D.gv.map(t => `<tr><td><b>${esc(t.ten)}</b></td><td>${esc(t.ma)}</td></tr>`).join('')}</tbody></table></div></section>
      <section class="card"><h2>Thêm giáo viên</h2><form id="vf"><div class="g2" style="margin-top:12px"><div><label class="fl" for="vt">Họ tên</label><input class="in" id="vt" required maxlength="60"></div><div><label class="fl" for="vm">Tên đăng nhập</label><input class="in" id="vm" required maxlength="30" autocapitalize="off" spellcheck="false" autocomplete="off"></div><div><label class="fl" for="vp">Mật khẩu ban đầu</label><input class="in" id="vp" required minlength="6" autocomplete="off"></div></div><button class="b p" id="vb">Thêm giáo viên</button></form></section>`;
    $('#vf').onsubmit = e => { e.preventDefault(); lam($('#vb'), 'g_themgv', { ten: $('#vt').value, ma: $('#vm').value, mk: $('#vp').value }, async r => { await taiLai(); veGv(el); nhac('Đã thêm ' + r.toi.ten); }); };
  }

  /* ---------- vào trang ---------- */
  function vao(loi) { $('#gvbtn').hidden = true; if (dlg.open) dlg.close(); Lop.dangNhap(app, mo, { giaoVien: true, loi }); }
  async function mo() {
    if (!Lop.bat) { app.innerHTML = '<p class="empty">Trang giáo viên chưa được kết nối với máy chủ lớp học.</p>'; return; }
    const t = Lop.toi(); if (!t) return vao();
    if (t.vai !== 'gv') { Lop.ra(); return vao('Tài khoản này là của học sinh. Đăng nhập bằng tài khoản giáo viên nhé.'); }
    app.innerHTML = '<p class="muted">Đang tải dữ liệu lớp…</p>';
    try { const [, b] = await Promise.all([taiLai(), BAI.length ? BAI : danhMuc()]); BAI = b; }
    catch (e) { if (e.phien) return vao(e.message); app.innerHTML = `<div class="empty">${esc(e.message)}<div class="row"><button type="button" class="b p" id="tl">Tải lại</button></div></div>`; $('#tl').onclick = mo; return; }
    const [a, id, tu] = location.hash.slice(1).split('-'); if (TABS[a]) tab = a;
    if (a === 'giao' && id) tab = 'kho'; if (tab === 'kho' && id) { const b = kho().find(b => b.id === id); if (b) chon.set(b.bai, b.tuans[0] || 0); }
    if (a === 'tuan' && (WK.some(w => w.n === +id) || id === '0')) { tab = 'giao'; tuan = +id; }
    if (a === 'them' && Lop.KN[id]) { tab = 'giao'; them = true; fk = id; if (WK.some(w => w.n === +tu)) tuan = +tu; ft = tuan; }
    ve(); if (tab === 'kho' && chon.size) $('#kg')?.scrollIntoView({ block: 'center' });
  }
  $('#tk').onclick = () => Lop.taiKhoan(dlg, () => { D = null; vao(); });
  mo();
})();
