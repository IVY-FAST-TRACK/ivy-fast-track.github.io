/* Máy chủ nhỏ cho FAST TRACK IVY: tài khoản, giao bài và điểm. Dữ liệu nằm trong một Google Sheet riêng của người cài.
   Cài đặt: chạy hàm caiDat một lần, rồi Triển khai dạng Ứng dụng web (Thực thi: Tôi, Người có quyền truy cập: Bất kỳ ai). */
var COT = {
  TaiKhoan: ['ma', 'vai', 'ten', 'lop', 'muoi', 'bam', 'doi', 'khoa', 'luc'],
  Giao: ['id', 'lop', 'hs', 'bai', 'ten', 'loai', 'link', 'han', 'ghichu', 'gv', 'luc', 'kn', 'tuan'],
  KetQua: ['hs', 'bai', 'cao', 'gan', 'lan', 'chitiet', 'luc'],
  Kho: ['id', 'ten', 'cau', 'gv', 'luc', 'kn', 'du_lieu'],
  Lop: ['lop', 'gv', 'luc']
};
var KN = ['listening', 'reading', 'writing', 'speaking'];
var NGAY = 864e5;

/* ---------- cài đặt ---------- */
function caiDat() { /* chạy lại được nhiều lần: chỉ thêm bảng còn thiếu, không xóa dữ liệu */
  var P = PropertiesService.getScriptProperties(), moi = !P.getProperty('sheet');
  var ss = moi ? SpreadsheetApp.create('FAST TRACK IVY - Lớp học') : SpreadsheetApp.openById(P.getProperty('sheet'));
  Object.keys(COT).forEach(function (n) { var s = ss.getSheetByName(n) || ss.insertSheet(n); s.getRange(1, 1, 1, COT[n].length).setValues([COT[n]]); s.setFrozenRows(1); });
  if (moi) {
    P.setProperty('sheet', ss.getId());
    P.setProperty('khoa', Utilities.getUuid() + Utilities.getUuid());
    P.setProperty('macai', Utilities.getUuid().slice(0, 8).toUpperCase());
  }
  var ma = P.getProperty('macai');
  Logger.log(ma ? 'MÃ CÀI ĐẶT: ' + ma + ' (dùng một lần để tạo tài khoản giáo viên đầu tiên)' : 'Đã có tài khoản giáo viên, không cần mã cài đặt nữa.');
}

/* ---------- đọc và ghi bảng ---------- */
var _ss = null;
function trang(n) { _ss = _ss || SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('sheet')); return _ss.getSheetByName(n); }
function doc(n) {
  var v = trang(n).getDataRange().getDisplayValues(), h = COT[n];
  return v.slice(1).map(function (r, i) { var o = { _r: i + 2 }; h.forEach(function (k, j) { o[k] = r[j] === undefined ? '' : String(r[j]); }); if (n === 'Kho') { o._du = r.slice(h.length - 1); var p = o.kn.split('@'); o.kn = p[0]; o.tuan = p[1] || ''; } return o; }); /* cột kn của Kho ghi 'reading@3': kĩ năng và tuần */
}
/* bỏ ký tự đầu có thể biến ô thành công thức */
function chu(s, max) { return String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').replace(/^[\s=+\-@']+/, '').trim().slice(0, max || 200); }
/* như chu() nhưng giữ xuống dòng, dùng cho bài viết của học sinh */
function chuDai(s, max) { return String(s === undefined || s === null ? '' : s).replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f]+/g, ' ').replace(/^[\s=+\-@']+/, '').trim().slice(0, max); }
function kn(x) { return KN.indexOf(x) >= 0 ? x : 'reading'; }
function tuan(x) { x = Math.floor(+x); return x >= 1 && x <= 60 ? String(x) : ''; }
function tenLop(x) { return chu(x, 30).toUpperCase(); }
function moLop(lop, gv) { if (!doc('Lop').some(function (x) { return x.lop === lop; })) them('Lop', [[lop, gv, new Date().toISOString()]]); }
function them(n, rows) {
  if (!rows.length) return;
  var s = trang(n), w = Math.max.apply(null, rows.map(function (r) { return r.length; })), at = s.getLastRow() + 1;
  rows = rows.map(function (r) { r = r.map(String); while (r.length < w) r.push(''); return r; });
  if (at + rows.length - 1 > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), at + rows.length - 1 - s.getMaxRows());
  if (w > s.getMaxColumns()) s.insertColumnsAfter(s.getMaxColumns(), w - s.getMaxColumns());
  s.getRange(at, 1, rows.length, w).setNumberFormat('@').setValues(rows);
}
function sua(n, o) { var h = COT[n]; trang(n).getRange(o._r, 1, 1, h.length).setNumberFormat('@').setValues([h.map(function (k) { return String(o[k]); })]); }
function hang(n, o) { return COT[n].map(function (k) { return o[k] === undefined ? '' : o[k]; }); }

/* ---------- mật khẩu và phiên đăng nhập ---------- */
function hex(b) { return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); }
function bam(mk, muoi) { var h = muoi + mk; for (var i = 0; i < 100; i++) h = hex(Utilities.computeHmacSha256Signature(h + mk, muoi)); return h; }
function ky(s) { return hex(Utilities.computeHmacSha256Signature(s, PropertiesService.getScriptProperties().getProperty('khoa'))); }
function the(t) { var s = t.ma + '.' + t.doi + '.' + (Date.now() + (t.vai === 'gv' ? 7 : 30) * NGAY); return s + '.' + ky(s); }
function bang(a, b) { if (a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function ai(the_) {
  var p = String(the_ || '').split('.'); if (p.length !== 4) loi('phien');
  if (!bang(ky(p.slice(0, 3).join('.')), p[3]) || +p[2] < Date.now()) loi('phien');
  var t = doc('TaiKhoan').filter(function (x) { return x.ma === p[0]; })[0];
  if (!t || t.khoa || t.doi !== p[1]) loi('phien');
  return t;
}
function datMk(t, mk) { mk = String(mk || ''); if (mk.length < 6 || mk.length > 100) loi('Mật khẩu cần ít nhất 6 ký tự.'); t.muoi = Utilities.getUuid(); t.bam = bam(mk, t.muoi); t.doi = String((+t.doi || 0) + 1); }
function loi(m) { var e = new Error(m); e.ro = true; throw e; }
var ho = function (t) { return { ma: t.ma, vai: t.vai, ten: t.ten, lop: t.lop }; };

function tenMa(ten, co) {
  var w = ten.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, ' ').trim().split(/\s+/).filter(String);
  var g = w.length ? w[w.length - 1] + w.slice(0, -1).map(function (x) { return x.charAt(0); }).join('') : 'hocsinh', m = g, i = 2;
  while (co[m]) m = g + i++;
  co[m] = 1; return m;
}

/* ---------- các việc web gọi tới ---------- */
var VIEC = {
  /* tạo giáo viên đầu tiên bằng mã cài đặt */
  caidat: function (d) {
    var P = PropertiesService.getScriptProperties(), ma = P.getProperty('macai');
    if (!ma) loi('Hệ thống đã có tài khoản giáo viên. Thầy cô đăng nhập nhé.');
    chan('macai'); if (!bang(ma, chu(d.macai).toUpperCase())) { sai('macai'); loi('Mã cài đặt chưa đúng.'); }
    var t = giaoVien(d, {}); P.deleteProperty('macai'); return { the: the(t), toi: ho(t) };
  },
  vao: function (d) {
    var ma = chu(d.ma, 40).toLowerCase(); chan(ma);
    var t = doc('TaiKhoan').filter(function (x) { return x.ma === ma; })[0];
    if (!t || t.khoa || !bang(bam(String(d.mk || ''), t.muoi), t.bam)) { sai(ma); loi('Tên đăng nhập hoặc mật khẩu chưa đúng.'); }
    CacheService.getScriptCache().remove('sai.' + ma);
    return { the: the(t), toi: ho(t) };
  },
  doimk: function (d, t) { if (t.vai !== 'gv') loi('Mật khẩu do giáo viên đặt. Em nhờ giáo viên đổi giúp nhé.'); chan(t.ma); if (!bang(bam(String(d.cu || ''), t.muoi), t.bam)) { sai(t.ma); loi('Mật khẩu hiện tại chưa đúng.'); } datMk(t, d.moi); sua('TaiKhoan', t); return { the: the(t) }; },

  /* học sinh */
  cuatoi: function (d, t) {
    var kq = {}; doc('KetQua').forEach(function (k) { if (k.hs === t.ma) kq[k.bai] = { cao: +k.cao, lan: +k.lan, cho: k.chitiet.indexOf('Chưa chấm') === 0 }; });
    return { toi: ho(t), giao: doc('Giao').filter(function (g) { return cho(g, t); }).map(function (g) { return { bai: g.bai, ten: g.ten, loai: g.loai, link: g.link, han: g.han, ghichu: g.ghichu, luc: g.luc, kn: g.kn, tuan: g.tuan }; }), kq: kq };
  },
  nop: function (d, t) {
    if (t.vai !== 'hs') return {};
    var duoc = {}; doc('Giao').forEach(function (g) { if (cho(g, t)) duoc[g.bai] = 1; });
    var cu = {}; doc('KetQua').forEach(function (k) { if (k.hs === t.ma) cu[k.bai] = k; });
    var moi = [], luc = new Date().toISOString();
    (d.ds || []).slice(0, 50).forEach(function (x) {
      var bai = chu(x.bai, 80), diem = Math.max(0, Math.min(100, Math.round(+x.diem || 0))); if (!duoc[bai]) return;
      var k = cu[bai], ct = chuDai(x.chitiet, 12000);
      if (k) { k.cao = Math.max(+k.cao, diem); k.gan = diem; k.lan = +k.lan + (x.lan ? 1 : 0); if (ct) k.chitiet = ct; k.luc = luc; if (k._r) sua('KetQua', k); }
      else { k = cu[bai] = { hs: t.ma, bai: bai, cao: diem, gan: diem, lan: x.lan ? 1 : 0, chitiet: ct, luc: luc }; moi.push(k); }
    });
    them('KetQua', moi.map(function (k) { return hang('KetQua', k); })); return {};
  },
  bai: function (d, t) {
    var id = chu(d.id, 40);
    if (t.vai !== 'gv' && !doc('Giao').some(function (g) { return g.bai === 'b:' + id && cho(g, t); })) loi('Bài này chưa được giao cho em.');
    var b = doc('Kho').filter(function (x) { return x.id === id; })[0]; if (!b) loi('Bài này không còn trong kho.');
    return { goi: b._du.map(function (s) { return s.slice(1); }).join(''), kn: b.kn, tuan: b.tuan, ten: b.ten };
  },

  /* giáo viên */
  g_tatca: function () {
    return {
      hs: doc('TaiKhoan').filter(function (x) { return x.vai === 'hs'; }).map(function (x) { return { ma: x.ma, ten: x.ten, lop: x.lop, khoa: !!x.khoa }; }),
      gv: doc('TaiKhoan').filter(function (x) { return x.vai === 'gv' && !x.khoa; }).map(ho),
      giao: doc('Giao').map(function (g) { delete g._r; return g; }),
      kq: doc('KetQua').map(function (k) { return { hs: k.hs, bai: k.bai, cao: +k.cao, gan: +k.gan, lan: +k.lan, chitiet: k.chitiet, luc: k.luc }; }),
      kho: doc('Kho').map(function (b) { return { id: b.id, ten: b.ten, cau: b.cau, luc: b.luc, kn: b.kn, tuan: b.tuan, gv: b.gv }; }),
      lop: doc('Lop').map(function (x) { return x.lop; }),
      sheet: 'https://docs.google.com/spreadsheets/d/' + PropertiesService.getScriptProperties().getProperty('sheet')
    };
  },
  g_taolop: function (d, t) {
    var lop = tenLop(d.lop); if (!lop) loi('Thầy cô nhập tên lớp nhé.');
    if (doc('Lop').some(function (x) { return x.lop === lop; }) || doc('TaiKhoan').some(function (x) { return x.lop === lop; })) loi('Lớp ' + lop + ' đã có rồi.');
    moLop(lop, t.ma); return { lop: lop };
  },
  g_xoalop: function (d) {
    var lop = tenLop(d.lop); if (doc('TaiKhoan').some(function (x) { return x.lop === lop; })) loi('Lớp này còn học sinh. Thầy cô chuyển các em sang lớp khác trước.');
    var g = doc('Giao').filter(function (x) { return x.lop === lop; }); for (var i = g.length - 1; i >= 0; i--) trang('Giao').deleteRow(g[i]._r);
    var l = doc('Lop').filter(function (x) { return x.lop === lop; })[0]; if (l) trang('Lop').deleteRow(l._r); return {};
  },
  g_themhs: function (d, gv) { /* ds: [{ten, mk}], mật khẩu do giáo viên đặt */
    var lop = tenLop(d.lop); if (!lop) loi('Thầy cô nhập tên lớp nhé.');
    var ds = (d.ds || []).map(function (x) { return { ten: chu(x.ten, 60), mk: String(x.mk || '') }; }).filter(function (x) { return x.ten; }); if (!ds.length) loi('Thầy cô nhập ít nhất một học sinh nhé.'); if (ds.length > 40) loi('Mỗi lần thêm tối đa 40 học sinh.');
    var co = {}; doc('TaiKhoan').forEach(function (x) { co[x.ma] = 1; });
    var ra = [], rows = ds.map(function (x) { var ten = x.ten, mk = x.mk, t = { ma: tenMa(ten, co), vai: 'hs', ten: ten, lop: lop, khoa: '', luc: new Date().toISOString() }; datMk(t, mk); ra.push({ ten: ten, lop: lop, ma: t.ma, mk: mk }); return hang('TaiKhoan', t); });
    them('TaiKhoan', rows); moLop(lop, gv.ma); return { ds: ra };
  },
  g_suahs: function (d, gv) {
    var t = doc('TaiKhoan').filter(function (x) { return x.ma === d.ma && x.vai === 'hs'; })[0]; if (!t) loi('Không tìm thấy học sinh này.');
    if (d.lop !== undefined && tenLop(d.lop)) { t.lop = tenLop(d.lop); moLop(t.lop, gv.ma); }
    if (d.khoa !== undefined) { t.khoa = d.khoa ? '1' : ''; }
    if (d.mk !== undefined) datMk(t, d.mk);
    sua('TaiKhoan', t); return {};
  },
  g_themgv: function (d) { var co = {}; doc('TaiKhoan').forEach(function (x) { co[x.ma] = 1; }); return { toi: ho(giaoVien(d, co)) }; },
  g_giao: function (d, t) {
    var lop = chu(d.lop, 30).toUpperCase(), hs = (d.hs || []).map(function (x) { return chu(x, 40); }).join(','); if (!lop) loi('Thầy cô chọn lớp nhé.');
    var ds = (d.bai || []).slice(0, 60); if (!ds.length) loi('Thầy cô chọn ít nhất một bài nhé.');
    var han = /^\d{4}-\d\d-\d\d$/.test(d.han || '') ? d.han : '', cu = {}; doc('Giao').forEach(function (g) { cu[g.lop + '|' + g.hs + '|' + g.bai] = g; });
    var moi = [], luc = new Date().toISOString();
    ds.forEach(function (b) {
      var o = { id: 'g' + Utilities.getUuid().slice(0, 12), lop: lop, hs: hs, bai: chu(b.bai, 80), ten: chu(b.ten, 200), loai: chu(b.loai, 60), link: /^(#[\w.-]+|bai\.html#b=[\w-]+)$/.test(b.link) ? b.link : '', han: han, ghichu: chu(d.ghichu, 300), gv: t.ma, luc: luc, kn: kn(b.kn), tuan: tuan(b.tuan) };
      var c = cu[lop + '|' + hs + '|' + o.bai];
      if (c) { c.han = o.han; c.ghichu = o.ghichu; c.tuan = o.tuan || c.tuan; sua('Giao', c); } else moi.push(hang('Giao', o)); /* đã giao rồi thì chỉ đổi hạn và ghi chú */
    });
    them('Giao', moi); return { moi: moi.length, sua: ds.length - moi.length };
  },
  g_go: function (d) { var g = doc('Giao').filter(function (x) { return x.id === d.id; })[0]; if (g) trang('Giao').deleteRow(g._r); return {}; },
  g_luubai: function (d, t) {
    var id = 'p' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    them('Kho', [hangKho(id, d, t.ma)]); return { id: id };
  },
  /* sửa bài đã có: giữ nguyên mã bài, nên lớp đang được giao thấy ngay bản mới */
  g_suabai: function (d) {
    var id = chu(d.id, 40), b = doc('Kho').filter(function (x) { return x.id === id; })[0]; if (!b) loi('Bài này không còn trong kho.');
    var r = hangKho(id, d, b.gv), w = COT.Kho.length - 1 + b._du.length, s = trang('Kho'); while (r.length < w) r.push(''); /* xóa phần thừa của bản cũ */
    if (r.length > s.getMaxColumns()) s.insertColumnsAfter(s.getMaxColumns(), r.length - s.getMaxColumns());
    s.getRange(b._r, 1, 1, r.length).setNumberFormat('@').setValues([r]);
    doc('Giao').forEach(function (g) { if (g.bai === 'b:' + id) { var k = kn(d.kn); g.ten = r[1]; g.kn = k; g.tuan = tuan(d.tuan) || g.tuan; g.loai = k.charAt(0).toUpperCase() + k.slice(1); sua('Giao', g); } });
    return { id: id };
  },
  g_xoabai: function (d) {
    if (doc('Giao').some(function (g) { return g.bai === 'b:' + d.id; })) loi('Bài này đang được giao. Thầy cô gỡ bài khỏi lớp trước.');
    var b = doc('Kho').filter(function (x) { return x.id === d.id; })[0]; if (b) trang('Kho').deleteRow(b._r); return {};
  }
};
function hangKho(id, d, gv) {
  var goi = String(d.goi || ''); if (!/^[01][\w-]+$/.test(goi)) loi('Bài này chưa đọc được.'); if (goi.length > 1500000) loi('Bài này quá dài để lưu vào kho.');
  var r = [id, chu(d.ten, 200) || 'Bài tập', String(+d.cau || 0), gv, new Date().toISOString(), kn(d.kn) + (tuan(d.tuan) ? '@' + tuan(d.tuan) : '')];
  for (var i = 0; i < goi.length; i += 45000) r.push('x' + goi.slice(i, i + 45000)); /* một ô chứa tối đa 50.000 ký tự */
  return r;
}
function cho(g, t) { return g.hs ? g.hs.split(',').indexOf(t.ma) >= 0 : g.lop === t.lop; }
function giaoVien(d, co) {
  var ma = chu(d.ma, 40).toLowerCase(), ten = chu(d.ten, 60);
  if (!/^[a-z][a-z0-9._-]{2,29}$/.test(ma) || ma.indexOf('.') >= 0) loi('Tên đăng nhập gồm 3 đến 30 chữ không dấu hoặc số, bắt đầu bằng chữ.');
  if (!ten) loi('Thầy cô nhập họ tên nhé.'); if (co[ma]) loi('Tên đăng nhập này đã có người dùng.');
  var t = { ma: ma, vai: 'gv', ten: ten, lop: '', khoa: '', luc: new Date().toISOString() }; datMk(t, d.mk); them('TaiKhoan', [hang('TaiKhoan', t)]); return t;
}
/* sai 8 lần thì chờ 10 phút */
function chan(k) { if (+CacheService.getScriptCache().get('sai.' + k) >= 8) loi('Nhập sai nhiều lần. Đợi 10 phút rồi thử lại nhé.'); }
function sai(k) { var C = CacheService.getScriptCache(); C.put('sai.' + k, String((+C.get('sai.' + k) || 0) + 1), 600); }

function lam(d) {
  _ss = null;
  var doi = !/^(vao|cuatoi|bai|g_tatca)$/.test(d.viec), L = null;
  try {
    if (!Object.prototype.hasOwnProperty.call(VIEC, d.viec)) loi('Không có việc này.');
    if (!PropertiesService.getScriptProperties().getProperty('sheet')) loi('Chưa chạy hàm caiDat.');
    if (doi) { L = LockService.getScriptLock(); L.waitLock(20000); }
    var t = d.viec === 'vao' || d.viec === 'caidat' ? null : ai(d.the);
    if (d.viec.indexOf('g_') === 0 && t.vai !== 'gv') loi('Chỉ giáo viên mới làm được việc này.');
    var r = VIEC[d.viec](d, t) || {}; r.ok = true; return r;
  } catch (e) {
    if (!e.ro) console.error(e); return { ok: false, loi: e.ro ? e.message : 'Hệ thống đang bận, thử lại sau ít phút nhé.' };
  } finally { if (L) { SpreadsheetApp.flush(); L.releaseLock(); } }
}
function doPost(e) { var d; try { d = JSON.parse(e.postData.contents); } catch (x) { d = {}; } return tra(lam(d)); }
function doGet() { return tra({ ok: true, ten: 'FAST TRACK IVY' }); }
function tra(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
