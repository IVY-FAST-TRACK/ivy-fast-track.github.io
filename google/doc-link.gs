/* Đọc hộ file từ link Google Docs hoặc Google Drive cho trang tạo bài tập.
   Chỉ mở được file đã chia sẻ "Bất kỳ ai có đường liên kết". Không đọc file riêng tư
   và không dùng quyền Drive của người cài. */
var MAX_MB = 30;

function doGet(e) {
  var id = String((e && e.parameter && e.parameter.id) || ''), key = String((e && e.parameter && e.parameter.key) || '');
  if (!id) return reply({ ok: true, ready: true });
  if (!/^[\w-]{15,100}$/.test(id) || !/^[\w-]{0,60}$/.test(key)) return reply({ ok: false, error: 'link' });
  var rk = key ? '&resourcekey=' + key : '';
  var docs = 'https://docs.google.com/document/d/' + id + '/export?format=pdf' + rk;
  var drive = 'https://drive.usercontent.google.com/download?id=' + id + '&export=download&confirm=t' + rk;
  var urls = e.parameter.doc === '1' ? [docs, drive] : [drive, docs], error = 'private';
  for (var i = 0; i < urls.length; i++) {
    var r;
    try { r = UrlFetchApp.fetch(urls[i], { muteHttpExceptions: true }); }
    catch (x) { if (/size|large|limit/i.test(String(x))) error = 'big'; continue; }
    if (r.getResponseCode() !== 200) continue;
    var b = r.getContent();
    if (b.length > MAX_MB * 1e6) { error = 'big'; continue; }
    var head = String.fromCharCode.apply(null, b.slice(0, 1024).map(function (c) { return c & 255; }));
    if (head.indexOf('%PDF') >= 0) return reply({ ok: true, data: Utilities.base64Encode(b) });
    if (head.indexOf('PK') === 0) error = 'word';
  }
  return reply({ ok: false, error: error });
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* Bấm Chạy hàm này một lần để cấp quyền "Kết nối với dịch vụ bên ngoài". */
function capQuyen() {
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
}
