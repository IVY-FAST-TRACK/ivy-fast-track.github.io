/* Trang tạo bài tập từ PDF. File PDF được đọc ngay trên máy giáo viên, không gửi đi đâu. */
'use strict';
(() => {
  const P = TaoBaiParser, esc = Bai.esc, $ = s => document.querySelector(s), tb = $('#tb');
  const MAX_PAGES = 40, V = new URL('vendor/', document.baseURI).href;
  let ex = null, pages = [], warn = [], id = '', kho = null, ban = false, busy = false, ocrWorker = null;
  let sayT; const say = m => { const s = $('#say'); s.textContent = m; s.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove('on'), 3000); };

  /* ---------- bài đã lưu trên máy ---------- */
  const KEY = 'ftivy.taobai';
  const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const put = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch { return false; } };
  let saveT; function save() { ban = true; clearTimeout(saveT); saveT = setTimeout(flush, 400); }
  function flush() { clearTimeout(saveT); if (!ex) return; const a = all(); a[id] = { at: Date.now(), ex, kho, ban }; if (!put(a)) say('Bộ nhớ trình duyệt đã đầy, bài này chưa được lưu'); }
  addEventListener('pagehide', flush);

  /* ---------- đọc PDF ---------- */
  let pdfjs;
  async function loadPdf(data) {
    pdfjs ||= await import(V + 'pdfjs/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = V + 'pdfjs/pdf.worker.min.mjs';
    return pdfjs.getDocument({ data, standardFontDataUrl: V + 'pdfjs/standard_fonts/', wasmUrl: V + 'pdfjs/wasm/' }).promise;
  }
  /* ---------- link Google Docs, Google Drive ---------- */
  /* Trình duyệt không được tải thẳng file từ Google, nên phải nhờ script google/doc-link.gs. Để trống thì ô dán link mở bản PDF cho giáo viên tải về rồi chọn lại từ máy. */
  const DOC_LINK = window.IVY_DOC_LINK || '';
  const SHARE = 'Web chưa đọc được file từ link này. Thầy cô mở file, bấm Chia sẻ, đổi Quyền truy cập chung thành “Bất kỳ ai có đường liên kết”, rồi thử lại. Nếu vẫn chưa được, thầy cô tải file về dạng PDF rồi chọn từ máy.';
  /* trả về {id, doc, key}: doc = true là Google Docs, false là file trên Drive, null là chưa rõ */
  function driveLink(text) {
    const raw = text.trim(); let u;
    try { u = new URL(/^https?:/i.test(raw) ? raw : 'https://' + raw); } catch { throw new Error('Đây chưa phải là một link. Thầy cô sao chép lại link của file nhé.'); }
    if (!/^(?:docs|drive|drive\.usercontent)\.google\.com$/.test(u.hostname)) throw new Error('Web chỉ đọc được link Google Docs hoặc file PDF trên Google Drive.');
    if (/\/folders\//.test(u.pathname)) throw new Error('Đây là link thư mục. Thầy cô mở thư mục, chọn một file rồi sao chép link của file đó.');
    if (/\/(?:spreadsheets|presentation|forms)\//.test(u.pathname)) throw new Error('Web chưa đọc được Google Sheets, Slides và Forms. Thầy cô dùng link Google Docs hoặc PDF.');
    if (/\/d\/e\//.test(u.pathname)) throw new Error('Đây là link xuất bản lên web. Thầy cô bấm Chia sẻ trong Google Docs rồi sao chép link ở đó.');
    const id = (u.pathname.match(/\/d\/([\w-]{15,})/) || [])[1] || u.searchParams.get('id');
    if (!id || !/^[\w-]{15,}$/.test(id)) throw new Error('Link này bị thiếu mã file. Thầy cô sao chép lại link của file nhé.');
    return { id, doc: /\/document\//.test(u.pathname) ? true : /\/file\//.test(u.pathname) ? false : null, key: u.searchParams.get('resourcekey') || '' };
  }
  const pdfUrl = ({ id, doc, key }) => (doc ? `https://docs.google.com/document/d/${id}/export?format=pdf` : `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`) + (key ? '&resourcekey=' + encodeURIComponent(key) : '');
  async function fromDrive({ id, doc, key }, step) {
    step('Đang lấy file từ Google', 2);
    let r; try { r = await (await fetch(`${DOC_LINK}?id=${id}${doc ? '&doc=1' : ''}${key ? '&key=' + encodeURIComponent(key) : ''}`)).json(); }
    catch { throw new Error('Chưa kết nối được với Google. Thầy cô thử lại, hoặc tải file về dạng PDF rồi chọn từ máy.'); }
    if (r.ok && r.data) return Uint8Array.from(atob(r.data), c => c.charCodeAt(0));
    throw new Error({ word: 'Đây là file Word trên Drive. Thầy cô mở file bằng Google Docs, chọn Tệp, Lưu dưới dạng Google Tài liệu, rồi dán link mới.', big: 'File này nặng hơn 30 MB nên không đọc qua link được. Thầy cô tách riêng các trang cần dùng, hoặc tải file về rồi chọn từ máy.' }[r.error] || SHARE);
  }
  function textLines(tc, vp, page) {
    const out = []; let cur = null;
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) { if (cur && it.str) cur.t += ' '; continue; }
      const m = pdfjs.Util.transform(vp.transform, it.transform), h = Math.hypot(m[2], m[3]) || 10, x = m[4], y = m[5];
      if (cur && Math.abs(y - cur.y) < h * .5 && x >= cur.x1 - h) {
        cur.t += (x - cur.x1 > h * .18 ? ' ' : '') + it.str; cur.x1 = x + it.width; cur.y0 = Math.min(cur.y0, y - h);
      } else { cur = { t: it.str, x0: x, x1: x + it.width, y, y0: y - h, y1: y, page }; out.push(cur); }
    }
    return out;
  }
  function loadScript(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không tải được phần đọc ảnh')); document.head.append(s); }); }
  let onOcr = () => { };
  async function ocr(canvas, scale, page) {
    if (!ocrWorker) {
      if (!window.Tesseract) await loadScript(V + 'tesseract/tesseract.min.js');
      /* thiếu file nhận diện chữ thì báo lỗi, không đứng chờ mãi */
      ocrWorker = await new Promise((ok, no) => Tesseract.createWorker('eng', 1, { errorHandler: () => no(new Error('Không tải được phần nhận diện chữ. Thầy cô kiểm tra mạng rồi thử lại.')), workerPath: V + 'tesseract/worker.min.js', corePath: V + 'tesseract/tesseract-core-simd-lstm.wasm.js', langPath: V + 'tesseract', logger: m => onOcr(m) }).then(ok, no));
    }
    const { data } = await ocrWorker.recognize(canvas, {}, { blocks: true, text: false });
    return (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines))
      .map(l => ({ c: l.confidence, t: ocrText(l), x0: l.bbox.x0 / scale, x1: l.bbox.x1 / scale, y0: l.bbox.y0 / scale, y1: l.bbox.y1 / scale, page })).filter(l => l.c > 25 || /\.{6}/.test(l.t));
  }
  const buoc = name => (t, p) => { tb.innerHTML = `<h1>Đang đọc ${esc(name)}</h1><div class="prg" role="status"><b>${esc(t)}</b><div><i style="width:${p}%"></i></div><p class="muted">File được đọc ngay trên máy này. Trang scan mất lâu hơn trang có chữ.</p></div>`; };
  const loiFile = e => e.name === 'PasswordException' ? 'File này có mật khẩu. Thầy cô bỏ mật khẩu rồi tải lại.' : e.name === 'InvalidPDFException' ? 'File này không phải PDF hoặc đã bị hỏng.' : e.message;
  const tatOcr = () => { if (ocrWorker) { ocrWorker.terminate(); ocrWorker = null; } };
  const nhanDien = (step, ten, base, phan) => { onOcr = m => { if (m.status === 'recognizing text') step(`${ten}: đang nhận diện chữ trong ảnh`, base + m.progress * phan); else if (/load/.test(m.status)) step('Đang tải bộ nhận diện chữ, chỉ lần đầu mới lâu', base); }; };
  /* đọc hết các trang PDF, trả về các dòng chữ và ảnh từng trang */
  async function readPdf(data, force, step) {
    const doc = await loadPdf(data), n = Math.min(doc.numPages, MAX_PAGES), lines = [], imgs = []; let scanned = 0;
    for (let i = 1; i <= n; i++) {
      const base = (i - 1) / n * 95 + 4; step(`Trang ${i}/${n}`, base);
      const page = await doc.getPage(i), vp = page.getViewport({ scale: 1 });
      const tl = textLines(await page.getTextContent(), vp, i);
      const chars = tl.reduce((s, l) => s + l.t.trim().length, 0);
      const need = force || chars < 10 || (chars < 200 && await hasImage(page));
      const draw = async w => { const scale = Math.min(w / vp.width, 4), v = page.getViewport({ scale }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise; return { c, scale }; };
      const { c, scale } = await draw(need ? 2000 : 1000);
      if (need) { if (hasInk(c)) { scanned++; nhanDien(step, `Trang ${i}/${n}`, base, 95 / n); lines.push(...await ocr(c, scale, i)); } } else lines.push(...tl);
      imgs.push(shrink(c)); page.cleanup();
    }
    const total = doc.numPages; doc.loadingTask.destroy();
    return { lines, imgs, scanned, total, n };
  }
  async function scan(file, force) {
    if (busy) return; busy = true; const step = buoc(file.name);
    try {
      step('Đang mở file', 3);
      const f = await readPdf(file.drive ? await fromDrive(file.drive, step) : new Uint8Array(await file.arrayBuffer()), force, step);
      const r = P.parse(f.lines);
      if (!r.ex.parts.length) throw new Error('Không thấy chữ nào đọc được trong file này. Nếu là ảnh chụp mờ, thầy cô thử bản scan rõ hơn.');
      ex = r.ex; warn = r.warn; pages = f.imgs; keyMsg = null; kho = null; ban = true; id = 'b' + Date.now().toString(36);
      if (!ex.title) ex.title = file.drive ? 'Bài tập từ Google Drive' : file.name.replace(/\.pdf$/i, '');
      if (f.scanned) warn.unshift(`${f.scanned} trang là ảnh scan, chữ có thể bị nhận nhầm. Thầy cô so lại với bản gốc.`);
      if (f.total > f.n) warn.unshift(`File có ${f.total} trang, web chỉ đọc ${f.n} trang đầu.`);
      if (!P.numbers(ex).length) warn.unshift('Chưa nhận ra câu hỏi nào. Web tìm các dòng dạng “Questions 1–5”. Thầy cô có thể thêm nhóm câu hỏi ở cuối trang.');
      flush(); editor(); scrollTo(0, 0);
    } catch (e) { console.error(e); home(loiFile(e), file.link); }
    finally { tatOcr(); busy = false; }
  }

  /* ---------- lấy đáp án từ trang đáp án của sách (PDF hoặc ảnh chụp) ---------- */
  let keyMsg = null; // {text, ds}: thông báo và các đề để chọn, hiện trong khung Đáp án
  async function scanKey(files) {
    if (busy || !files.length) return; busy = true; const step = buoc('trang đáp án'), texts = [];
    try {
      for (const f of files) {
        if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') { const r = await readPdf(new Uint8Array(await f.arrayBuffer()), false, step); texts.push(...r.lines.map(l => l.t)); continue; }
        let im; try { im = await createImageBitmap(f); } catch { throw new Error('Không mở được ảnh này. Thầy cô dùng ảnh JPG, PNG hoặc file PDF.'); }
        const k = Math.min(1, 2600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k;
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); nhanDien(step, 'Ảnh đáp án', 5, 90); texts.push(...(await ocr(c, 1, 1)).map(l => l.t));
      }
      const ds = P.matchKey(ex, texts);
      if (!ds.length) keyMsg = { text: 'Chưa thấy đáp án nào khớp với số câu của bài này. Thầy cô kiểm tra lại đúng trang đáp án, hoặc dán đáp án ở dưới.' };
      else if (ds.length === 1) dien(ds[0]); else keyMsg = { text: 'File có nhiều phần đáp án khớp số câu. Thầy cô chọn đúng đề:', ds };
    } catch (e) { console.error(e); keyMsg = { text: loiFile(e) }; }
    finally { tatOcr(); busy = false; }
    editor(); $('#keybox').scrollIntoView({ block: 'center' });
  }
  function dien(s) { const n = P.applyKey(ex, s.key); save(); keyMsg = { text: `Đã điền ${n}/${P.numbers(ex).length} câu${s.label ? ' từ ' + s.label : ''}. Thầy cô so lại với sách trước khi giao.` }; }
  async function hasImage(page) { const O = pdfjs.OPS, ops = new Set((await page.getOperatorList()).fnArray); return [O.paintImageXObject, O.paintInlineImageXObject, O.paintImageMaskXObject].some(o => ops.has(o)); }
  /* hàng chấm "......" thấp hơn hẳn chữ, máy hay đọc nhầm thành chữ cái */
  function ocrText(l) {
    const hs = l.words.map(w => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b), h = hs[Math.floor(hs.length * .7)] || 0, full = Math.max(h, (l.bbox.y1 - l.bbox.y0) * .5);
    return l.words.map(w => { const wh = w.bbox.y1 - w.bbox.y0, ww = w.bbox.x1 - w.bbox.x0; return wh < full * .4 && ww > full * 1.5 ? '......' : w.text; }).join(' ').replace(/\|/g, 'I');
  }
  function shrink(c) { const w = Math.min(1000, c.width), o = document.createElement('canvas'); o.width = w; o.height = c.height * w / c.width; o.getContext('2d').drawImage(c, 0, 0, w, o.height); return o.toDataURL('image/jpeg', .8); }
  function hasInk(c) { const o = document.createElement('canvas'); o.width = o.height = 120; const g = o.getContext('2d'); g.drawImage(c, 0, 0, 120, 120); const d = g.getImageData(0, 0, 120, 120).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { lo = Math.min(lo, d[i + 1]); hi = Math.max(hi, d[i + 1]); } return hi - lo > 40; }

  function viaDownload(drive) {
    const url = pdfUrl(drive), a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.click();
    $('#next').innerHTML = `<p><b>Google đang tải file về máy.</b> Tải xong, thầy cô chọn file đó, thường nằm trong thư mục Tải về.</p><div class="row"><button type="button" class="b p" id="pick">Chọn file vừa tải</button><a class="b" href="${esc(url)}" target="_blank" rel="noopener">Tải lại</a></div><p class="hint">Nếu Google báo không có quyền, thầy cô đăng nhập đúng tài khoản xem được file, hoặc xin quyền xem file.</p>`;
    $('#pick').onclick = () => $('#file').click(); $('#pick').focus();
  }

  /* ---------- trang đầu ---------- */
  function home(err, link = '') {
    ex = null; pages = []; if (location.hash.startsWith('#sua-')) history.replaceState(null, '', location.pathname);
    const list = Object.entries(all()).sort((a, b) => b[1].at - a[1].at);
    tb.innerHTML = `<h1>Tạo bài tập từ PDF</h1><p class="muted" style="max-width:70ch;margin:6px 0 0">Tải file đề Reading hoặc Listening, hoặc dán link Google Drive. Web tự tách bài đọc, câu hỏi và đáp án nếu file có. Thầy cô xem lại rồi ${window.LopKho ? 'lưu vào kho để giao cho lớp' : 'gửi cho học viên'}.${window.LopKho ? ' <a href="giao-vien.html#kho">Mở Kho bài</a>' : ''}</p>
      ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
      <label class="drop" id="drop"><strong>Kéo file PDF vào đây</strong><span class="muted">hoặc chọn từ máy, tối đa ${MAX_PAGES} trang</span><br><span class="b p">Chọn file PDF</span><input type="file" id="file" accept="application/pdf,.pdf"></label>
      <form class="card" id="lf"><label for="link" style="margin-top:0">Hoặc dán link Google Docs, PDF trên Google Drive</label><div class="row link"><input type="text" id="link" inputmode="url" autocomplete="off" placeholder="https://docs.google.com/document/d/…" value="${esc(link)}"><button class="b p">${DOC_LINK ? 'Đọc file từ link' : 'Lấy file từ link'}</button></div><p class="hint">${DOC_LINK ? 'File cần được chia sẻ ở chế độ “Bất kỳ ai có đường liên kết”.' : 'Google tải bản PDF về máy, sau đó thầy cô chọn file vừa tải.'}</p><div id="next" role="status"></div></form>
      <label class="chk"><input type="checkbox" id="force"> Đọc mọi trang như ảnh scan (dùng khi chữ đọc ra bị lỗi)</label>
      <h2 style="margin-top:26px">Bài đã tạo trên máy này</h2>
      ${list.length ? `<ul class="saved">${list.map(([k, v]) => `<li><span><b>${esc(v.ex.title || 'Chưa đặt tên')}</b><small>${P.numbers(v.ex).length} câu · ${v.kho ? (v.ban ? 'Có thay đổi chưa lưu vào kho · ' : 'Đã lưu vào kho · ') : ''}${new Date(v.at).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</small></span><button type="button" class="b" data-open="${k}">Mở</button><button type="button" class="mini" data-del="${k}">Xóa</button></li>`).join('')}</ul>` : '<p class="muted">Chưa có bài nào.</p>'}`;
    const go = f => { if (!f) return; if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return home('Web chỉ đọc được file PDF. File Word thì thầy cô lưu thành PDF trước.'); scan(f, $('#force').checked); };
    $('#file').onchange = e => go(e.target.files[0]);
    $('#lf').onsubmit = e => { e.preventDefault(); const v = $('#link').value; if (!v.trim()) return $('#link').focus(); let drive; try { drive = driveLink(v); } catch (x) { return home(x.message, v); } if (!DOC_LINK) return viaDownload(drive); scan({ name: 'file từ Google Drive', drive, link: v }, $('#force').checked); };
    const d = $('#drop'); d.ondragover = e => { e.preventDefault(); d.classList.add('on'); }; d.ondragleave = () => d.classList.remove('on'); d.ondrop = e => { e.preventDefault(); d.classList.remove('on'); go(e.dataTransfer.files[0]); };
    tb.querySelectorAll('[data-open]').forEach(b => b.onclick = () => moLai(b.dataset.open));
    tb.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (b.dataset.sure) { const a = all(); delete a[b.dataset.del]; put(a); home(); } else { b.dataset.sure = 1; b.textContent = 'Bấm lần nữa để xóa'; } });
  }

  /* ---------- kho bài của lớp ---------- */
  function moLai(k, w = []) { const v = all()[k]; id = k; ex = v.ex; kho = v.kho || null; ban = !!v.ban; warn = w; pages = []; keyMsg = null; editor(); scrollTo(0, 0); }
  const luuKho = () => { flush(); window.LopKho.mo(ex, P.numbers(ex).length, kho, (i, kn, tuan) => { kho = { id: i, kn, tuan }; ban = false; flush(); editor(); say('Đã lưu vào kho bài'); }); };
  async function suaKho(i) {
    const cu = Object.entries(all()).find(([, v]) => v.kho?.id === i);
    if (cu?.[1].ban) return moLai(cu[0], ['Đây là bản thầy cô đang sửa dở trên máy này, chưa lưu vào kho. Muốn bỏ bản này, thầy cô về danh sách, xóa nó rồi bấm Sửa lại trong Kho bài.']);
    try { const r = await window.LopKho.tai(tb, i); id = cu ? cu[0] : 'k' + i; ex = r.ex; kho = { id: i, kn: r.kn, tuan: r.tuan }; ban = false; warn = []; pages = []; keyMsg = null; flush(); editor(); }
    catch (e) { home(e.message); }
  }

  /* ---------- xem lại và sửa ---------- */
  const missing = () => ex.parts.flatMap(p => p.groups.flatMap(g => g.questions.filter(q => !q.a).map(q => q.n)));
  const keysOf = g => g.roman ? P.ROMAN : P.LETTERS;
  function answerField(g, q, path) {
    const ks = g.kind === 'tf' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : g.kind === 'yn' ? ['YES', 'NO', 'NOT GIVEN'] : g.kind === 'mcq' ? q.options.map((_, i) => P.LETTERS[i]) : g.options.length ? g.options.map((_, i) => keysOf(g)[i]) : null;
    const c = q.a ? '' : 'miss', at = `data-p="${path}.a" aria-label="Đáp án câu ${q.n}" class="ans ${c}"`;
    return ks ? `<select ${at}><option value="">Chưa có đáp án</option>${ks.map(k => `<option ${k === q.a ? 'selected' : ''}>${k}</option>`).join('')}</select>` : `<input type="text" ${at} value="${esc(q.a)}" placeholder="Đáp án">`;
  }
  function groupCard(g, pi, gi) {
    const pre = `parts.${pi}.groups.${gi}`, ns = g.questions.map(q => q.n), ta = (path, v, label, cls = '') => `<textarea data-p="${path}" rows="1" class="${cls}" aria-label="${esc(label)}">${esc(v)}</textarea>`;
    const opts = ['match', 'multi'].includes(g.kind) || (g.kind === 'gap' && g.options.length) ? `<label>Danh sách lựa chọn, mỗi dòng một mục</label><textarea data-opts="${pre}" rows="${Math.max(3, g.options.length)}" aria-label="Danh sách lựa chọn">${esc(g.options.join('\n'))}</textarea>${g.kind === 'match' ? `<label class="chk"><input type="checkbox" data-roman="${pre}" ${g.roman ? 'checked' : ''}> Đánh số i, ii, iii thay cho A, B, C</label>` : ''}` : '';
    return `<section class="card" data-g="${pi}.${gi}"><div class="hd"><h2>Câu ${ns.length ? ns[0] + (ns.length > 1 ? '–' + ns.at(-1) : '') : ''}</h2><select data-kind="${pre}" aria-label="Dạng câu hỏi">${Object.entries(P.KINDS).map(([k, n]) => `<option value="${k}" ${k === g.kind ? 'selected' : ''}>${n}</option>`).join('')}</select><button type="button" class="mini" data-rm="${pi}.${gi}">Xóa nhóm</button></div>
      <label>Hướng dẫn</label>${ta(pre + '.instr', g.instr, 'Hướng dẫn')}${opts}
      ${g.kind === 'gap' ? `<label>Nội dung cần điền</label><p class="hint">Chỗ trống viết là {${ns[0] ?? 1}}, số trong ngoặc là số câu.</p>${ta(pre + '.text', g.text || '', 'Nội dung cần điền', 'big')}` : ''}
      ${g.questions.map((q, qi) => { const path = `${pre}.questions.${qi}`; return `<div class="qe"><b>${q.n}</b>${g.kind === 'gap' || g.kind === 'multi' ? '<span class="hint">Đáp án' + (g.kind === 'gap' && !g.options.length ? ', nhiều cách viết thì cách nhau bằng dấu /' : '') + '</span>' : ta(path + '.q', q.q, 'Câu ' + q.n)}${answerField(g, q, path)}
        ${g.kind === 'mcq' ? `<div class="os">${q.options.map((o, i) => `<div><b>${P.LETTERS[i]}</b>${ta(`${path}.options.${i}`, o, `Câu ${q.n}, lựa chọn ${P.LETTERS[i]}`)}</div>`).join('')}</div>` : ''}</div>`; }).join('')}
      <div class="row"><button type="button" class="mini" data-addq="${pi}.${gi}">Thêm câu</button>${ns.length > 1 ? `<button type="button" class="mini" data-delq="${pi}.${gi}">Bớt câu cuối</button>` : ''}</div></section>`;
  }
  const at = path => { const ks = path.split('.'), last = ks.pop(); return [ks.reduce((o, k) => o[k], ex), last]; };
  function editor() {
    const y = scrollY, py = $('.pages')?.scrollTop || 0;
    tb.innerHTML = `<div class="bar2"><span id="stat"></span><button type="button" class="b" id="back">Về danh sách</button><button type="button" class="b" id="try">Xem thử</button>${window.LopKho ? `<button type="button" class="b" id="share">Gửi link hoặc file</button><button type="button" class="b p" id="kho">${kho ? 'Lưu thay đổi vào kho' : 'Lưu vào kho'}</button>` : '<button type="button" class="b p" id="share">Gửi cho học viên</button>'}</div>
      ${warn.length ? `<div class="warn"><b>Cần xem lại</b><ul>${warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
      <div class="edit ${pages.length ? '' : 'solo'}">${pages.length ? `<div class="pages" tabindex="0" aria-label="File gốc">${pages.map((s, i) => `<img src="${s}" alt="Trang ${i + 1} của file gốc">`).join('')}</div>` : ''}<div>
      <section class="card"><label for="title" style="margin-top:0">Tên bài</label><input type="text" id="title" data-p="title" value="${esc(ex.title)}"></section>
      <section class="card" id="keybox"><h2>Đáp án</h2>
        ${keyMsg ? `<div class="kmsg" role="status"><p>${esc(keyMsg.text)}</p>${keyMsg.ds ? keyMsg.ds.map((s, i) => { const ns = P.numbers(ex).filter(n => s.key[n]).slice(0, 4); return `<button type="button" class="b kc" data-kc="${i}"><b>${esc(s.label || 'Phần ' + (i + 1))}</b> ${ns.map(n => `${n} ${esc(s.key[n].slice(0, 24))}`).join(', ')}…</button>`; }).join('') : ''}</div>` : ''}
        <p class="hint">Chọn file PDF hoặc ảnh chụp trang đáp án cuối sách. Web tự tìm các câu của bài này và điền vào.</p>
        <div class="row"><button type="button" class="b p" id="kpick">Lấy từ trang đáp án</button><a class="b" id="zim" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent('site:zim.vn ' + (ex.parts.map(p => p.title).find(Boolean) || ex.title))}">Tra bài này trên ZIM</a></div><input type="file" id="kfile" accept="application/pdf,.pdf,image/*" multiple hidden>
        <label for="key">Hoặc dán đáp án</label><p class="hint">Mỗi dòng một câu, ví dụ: 14 iii.</p><textarea id="key" rows="3" placeholder="14 iii&#10;15 v&#10;21 A"></textarea><div class="row" style="margin-top:8px"><button type="button" class="b" id="usekey">Điền đáp án</button></div></section>
      ${ex.parts.map((p, pi) => `${ex.parts.length > 1 ? `<h2 style="margin:22px 0 10px">Phần ${pi + 1}</h2>` : ''}<section class="card"><h2>Bài đọc</h2><label>Tiêu đề</label><input type="text" data-p="parts.${pi}.title" value="${esc(p.title)}" aria-label="Tiêu đề bài đọc"><label>Nội dung, các đoạn cách nhau một dòng trống</label><textarea class="big" data-p="parts.${pi}.text" rows="10" aria-label="Nội dung bài đọc">${esc(p.text)}</textarea></section>
        ${p.groups.map((g, gi) => groupCard(g, pi, gi)).join('')}<button type="button" class="b" data-addg="${pi}" style="margin-bottom:18px">Thêm nhóm câu hỏi</button>`).join('')}</div></div>`;
    stat(); scrollTo(0, y); if ($('.pages')) $('.pages').scrollTop = py;
    const re = () => { save(); editor(); }, G = s => { const [p, g] = s.split('.'); return ex.parts[p].groups[g]; };
    tb.querySelectorAll('[data-p]').forEach(i => i.oninput = () => { const [o, k] = at(i.dataset.p); o[k] = i.value; if (i.classList.contains('ans')) i.classList.toggle('miss', !i.value); save(); stat(); });
    tb.querySelectorAll('[data-opts]').forEach(i => i.onchange = () => { const [o, k] = at(i.dataset.opts); const g = o[k]; g.options = i.value.replace(/\n+$/, '').split('\n').map(s => s.trim()); if (g.options.length === 1 && !g.options[0]) g.options = []; const ks = keysOf(g).slice(0, g.options.length); if (g.options.length) g.questions.forEach(q => { if (!ks.includes(q.a)) q.a = ''; }); re(); });
    tb.querySelectorAll('[data-roman]').forEach(i => i.onchange = () => { const [o, k] = at(i.dataset.roman), g = o[k], old = keysOf(g); g.roman = i.checked; g.questions.forEach(q => q.a = q.a ? keysOf(g)[old.indexOf(q.a)] || '' : ''); re(); });
    tb.querySelectorAll('[data-kind]').forEach(i => i.onchange = () => {
      const [o, k] = at(i.dataset.kind), g = o[k]; if (i.value === 'gap' && !g.text) g.text = g.questions.map(q => `${q.q || ''} {${q.n}}`.trim()).join('\n');
      g.kind = i.value; if (g.kind !== 'match') g.roman = false;
      if (g.kind === 'gap') g.options = [];
      if ((g.kind === 'match' || g.kind === 'multi') && !g.options.length) g.options = g.questions.find(q => q.options)?.options?.slice() || ['', '', '', ''];
      g.questions.forEach(q => { q.q ??= ''; if (g.kind === 'mcq') q.options ||= g.options.length ? [...g.options] : ['', '', '', '']; q.a = P.normAnswer(q.a, g); }); re();
    });
    tb.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Bấm lần nữa để xóa'; return; } const [p, g] = b.dataset.rm.split('.'); ex.parts[p].groups.splice(g, 1); re(); });
    const blank = (g, n) => { const q = { n, q: '', a: '' }; if (g.kind === 'mcq') q.options = ['', '', '', '']; if (g.kind === 'gap') g.text = (g.text || '') + `\n{${n}}`; return q; };
    tb.querySelectorAll('[data-addq]').forEach(b => b.onclick = () => { const g = G(b.dataset.addq); g.questions.push(blank(g, (g.questions.at(-1)?.n || 0) + 1)); re(); });
    tb.querySelectorAll('[data-delq]').forEach(b => b.onclick = () => { const g = G(b.dataset.delq), q = g.questions.pop(); if (g.kind === 'gap') g.text = g.text.replace(`{${q.n}}`, ''); re(); });
    tb.querySelectorAll('[data-addg]').forEach(b => b.onclick = () => { const n = Math.max(0, ...P.numbers(ex)) + 1; ex.parts[b.dataset.addg].groups.push({ kind: 'mcq', instr: '', options: [], roman: false, questions: [{ n, q: '', a: '', options: ['', '', '', ''] }] }); re(); });
    $('#kpick').onclick = () => $('#kfile').click(); $('#kfile').onchange = e => scanKey([...e.target.files]);
    tb.querySelectorAll('[data-kc]').forEach(b => b.onclick = () => { dien(keyMsg.ds[b.dataset.kc]); editor(); });
    $('#usekey').onclick = () => { const n = P.applyKey(ex, P.parseKey($('#key').value, P.numbers(ex))); if (n) re(); say(n ? `Đã điền đáp án cho ${n} câu` : 'Chưa đọc được đáp án nào, thầy cô xem lại cách viết'); };
    $('#back').onclick = () => { flush(); home(); }; $('#try').onclick = preview; $('#share').onclick = share; if ($('#kho')) $('#kho').onclick = luuKho;
  }
  function stat() { const n = P.numbers(ex).length, m = missing(); $('#stat').textContent = `${n} câu. ` + (m.length ? `${m.length} câu chưa có đáp án` : n ? 'Đã đủ đáp án' : ''); }
  function preview() {
    flush(); tb.innerHTML = '<div class="bar2"><span>Học viên sẽ thấy bài như thế này</span><button type="button" class="b p" id="bk">Quay lại sửa</button></div><div id="pv" style="margin-top:18px"></div>';
    Bai.render($('#pv'), structuredClone(ex)); $('#bk').onclick = editor; scrollTo(0, 0);
  }

  /* ---------- gửi cho học viên ---------- */
  async function share() {
    flush(); const data = await Bai.pack(ex), link = new URL('bai.html', document.baseURI).href + '#d=' + data, m = missing();
    tb.innerHTML = `<div class="bar2"><span>Gửi “${esc(ex.title)}” cho học viên</span><button type="button" class="b" id="bk">Quay lại sửa</button></div>
      ${m.length ? `<div class="warn"><b>${m.length} câu chưa có đáp án: ${m.join(', ')}</b><br>Học viên vẫn làm được, nhưng các câu này không được chấm điểm.</div>` : ''}
      <section class="card" style="margin-top:16px"><h2>Cách 1: gửi file</h2><p>Hợp để gửi qua Zalo. Học viên tải file về rồi mở bằng Chrome hoặc Safari trên máy tính.</p><button type="button" class="b p" id="dl">Tải file bài tập</button></section>
      <section class="card"><h2>Cách 2: gửi link</h2><p>Link chứa cả bài nên dài ${link.length.toLocaleString('vi-VN')} ký tự. Nên gắn link vào Google Classroom, Google Docs hoặc email. Zalo có thể cắt mất phần cuối.</p><div class="row"><button type="button" class="b p" id="cp">Sao chép link</button><a class="b" href="${esc(link)}" target="_blank" rel="noopener">Mở thử link</a></div></section>
      <p class="muted">Bài không được đăng công khai trên web, chỉ người có link hoặc file mới mở được. Sửa bài xong thì gửi lại link hoặc file mới.</p>`;
    scrollTo(0, 0); $('#bk').onclick = editor;
    $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(link); say('Đã sao chép link'); } catch { say('Trình duyệt không cho sao chép. Bấm “Mở thử link” rồi chép trên thanh địa chỉ.'); } };
    $('#dl').onclick = async () => {
      try {
        const [css, js] = await Promise.all(['bai.css', 'bai.js'].map(f => fetch(f).then(r => { if (!r.ok) throw 0; return r.text(); })));
        const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(ex.title)}</title><style>${css}</style></head><body><header class="top"><div><span class="brand"><span>IVY</span>FAST TRACK</span></div></header><main id="bai"></main><script type="text/plain" id="bai-data">${data}<\/script><script>${js}<\/script></body></html>`;
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = (ex.title || 'bai-tap').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) + '.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
      } catch { say('Chưa tải được file, thầy cô thử lại'); }
    };
  }
  const s = location.hash.match(/^#sua-([\w-]+)$/); if (s && window.LopKho) suaKho(s[1]); else home();
})();
