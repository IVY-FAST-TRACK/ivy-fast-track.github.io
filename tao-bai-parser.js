/* Đọc các dòng chữ lấy từ PDF và tách thành bài đọc, nhóm câu hỏi, đáp án.
   Đầu vào: mảng dòng {t, x0, x1, y0, y1, page}. Không dùng DOM, nên chạy thử được bằng Node. */
'use strict';
(function (root) {
  const KINDS = {
    tf: 'True / False / Not Given', yn: 'Yes / No / Not Given', mcq: 'Trắc nghiệm A, B, C, D',
    multi: 'Chọn nhiều đáp án', match: 'Nối / Chọn từ danh sách', gap: 'Điền vào chỗ trống'
  };
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv'];
  const DOTS = '(?:[.…_·‥] ?){3,}';
  const clean = t => t.replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '').replace(/[\u00a0\t]/g, ' ').replace(/ {2,}/g, ' ').trim();

  const GROUP = /^\W{0,2}Questions?\s+(\d{1,3})(?:\s*(?:[-–—~]|and|to|&)\s*(\d{1,3}))?\b[\s.:]*(.*)$/i;
  const PASSAGE = /^\W{0,2}READING\s+PASSAGE\s+(\d)\W*$/i;
  const PART = /^\W{0,2}(?:SECTION|PART)\s+(\d)\b\W*(?=Questions?\b|$)/i;
  const KEY = /^\W{0,2}(?:answer\s*keys?|answers?|key|đáp\s*án|(?:listening|reading)(?: and reading)? answer keys?)\b[^a-z]{0,12}$/i;
  const SPEND = /^You should spend about/i;
  const DROP = /^(?:Write|Mark) (?:your answers?|the (?:correct|appropriate) (?:letters?|numbers?))\b.*(?:box(?:es)?|answer sheet)|^(?:in )?box(?:es)? \d+.*answer sheet/i;

  /* Bỏ số trang, tên sách, dòng đầu trang và cuối trang lặp lại */
  function strip(lines) {
    const pages = new Set(lines.map(l => l.page)).size, byText = {};
    const edge = new Set();
    for (const p of new Set(lines.map(l => l.page))) {
      const ys = lines.filter(l => l.page === p).sort((a, b) => a.y0 - b.y0);
      [...ys.slice(0, 2), ...ys.slice(-2)].forEach(l => edge.add(l));
    }
    const k = l => l.t.toLowerCase().replace(/\d+/g, '#');
    edge.forEach(l => (byText[k(l)] ||= new Set()).add(l.page));
    return lines.filter(l => {
      if (!l.t || !/[\p{L}\p{N}]/u.test(l.t)) return new RegExp(DOTS).test(l.t);
      if (!edge.has(l)) return true;
      if (/^\W*(?:page\s*)?\d{1,3}(?:\s*(?:\/|of)\s*\d+)?\W*$/i.test(l.t)) return false;
      if (/^\W*(?:\d+\s*)?(?:Test \d|Reading|Listening|Writing|Speaking)(?:\s*\d+)?\W*$/i.test(l.t)) return false;
      if (/key\s+p\.?\s*\d+/i.test(l.t)) return false;
      return !(pages >= 3 && byText[k(l)].size >= Math.max(3, pages * .5) && !GROUP.test(l.t) && !PASSAGE.test(l.t));
    });
  }
  const joinText = (a, b) => !a ? b : /[a-z]-$/.test(a) && /^[a-z]/.test(b) ? a.slice(0, -1) + b : a + ' ' + b;
  const pct = (a, p) => { a = [...a].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0; };
  function pitch(lines) {
    const d = [];
    for (let i = 1; i < lines.length; i++) if (lines[i].page === lines[i - 1].page && lines[i].y0 > lines[i - 1].y0) d.push(lines[i].y0 - lines[i - 1].y0);
    return pct(d, .4) || 14;
  }

  /* Ghép dòng thành đoạn */
  function paragraphs(lines) {
    if (!lines.length) return [];
    const step = pitch(lines), out = []; let cur = null, prev = null, label = -1;
    const right = pct(lines.map(l => l.x1), .8), width = right - pct(lines.map(l => l.x0), .2);
    for (const l of lines) {
      const m = l.t.match(/^([A-N])\.?\s+(?=["“‘'(]?[A-Z0-9])/), li = m ? LETTERS.indexOf(m[1]) : -1;
      const alone = /^[A-N]$/.test(l.t) ? LETTERS.indexOf(l.t) : -1;
      const same = prev && prev.page === l.page, ended = prev && /[.!?]["”’')\]]*$/.test(prev.t);
      const gap = same && l.y0 - prev.y0 > step * 1.45, short = prev && prev.x1 < right - width * .12;
      let brk = !cur || gap || (ended && short);
      if (prev && !same) brk = ended && (short || /^["“‘']?[A-Z]/.test(l.t) && l.t.length < 60);
      if (prev && gap && !ended && /^[a-z]/.test(l.t)) brk = false;
      if ((li === label + 1 && (brk || ended)) || alone === label + 1) { brk = true; label++; }
      if (brk) { cur = { t: l.t }; out.push(cur); } else cur.t = joinText(cur.t, l.t);
      prev = l;
    }
    return out.map(p => p.t.replace(/^([A-N])\.?\s+/, (s, c) => LETTERS.indexOf(c) <= label ? c + '  ' : s)).filter(Boolean);
  }
  function passage(lines) {
    lines = [...lines];
    const s = lines.findIndex(l => SPEND.test(l.t));
    if (s >= 0) { let e = s; while (e < lines.length - 1 && e < s + 3 && !/\b(?:below|pages? [\d\s,and–-]+|following pages?)\W*$/i.test(lines[e].t)) e++; lines.splice(s, e - s + 1); }
    let title = '';
    if (lines.length) {
      const isHead = l => l && l.t.length < 90 && !/[.,;]$/.test(l.t) && !/^[A-N]\.?\s+[A-Z].{45,}/.test(l.t) && l.x1 - l.x0 < .85 * (pct(lines.map(x => x.x1), .8) - pct(lines.map(x => x.x0), .2));
      if (isHead(lines[0])) title = lines.shift().t;
    }
    return { title, text: paragraphs(lines).join('\n\n') };
  }

  /* Danh sách lựa chọn A, B, C… hoặc i, ii, iii… */
  function label(t, roman) {
    if (roman) {
      const m = t.match(/^\(?([ivxl1|!]{1,5})[.):]?\s+(\S.*)$/i); if (!m) return null;
      const k = m[1].toLowerCase().replace(/[l1|!]/g, 'i'), i = ROMAN.indexOf(k);
      return i < 0 ? null : { i, t: m[2] };
    }
    const m = t.match(/^\(?([A-Z])(?:[.):]\s*|\s+)(\S.*)$/); return m ? { i: LETTERS.indexOf(m[1]), t: m[2] } : null;
  }
  function takeOptions(lines, roman) {
    let bestRun = null;
    for (let s = 0; s < lines.length; s++) {
      const first = label(lines[s].t, roman); if (!first || first.i !== 0) continue;
      const opts = [first.t]; let e = s;
      const step = pitch(lines);
      for (let j = s + 1; j < lines.length; j++) {
        const x = label(lines[j].t, roman);
        if (x && x.i === opts.length) { opts.push(x.t); e = j; }
        else if (/^\W{0,2}\d{1,3}[.)]?\s/.test(lines[j].t) || (lines[j].page === lines[j - 1].page && lines[j].y0 - lines[j - 1].y0 > step * 2.2)) break;
        else if (j === e + 1 || lines[j].y0 - lines[j - 1].y0 < step * 1.6) { opts[opts.length - 1] = joinText(opts.at(-1), lines[j].t); e = j; }
        else break;
      }
      if (opts.length >= 2 && (!bestRun || opts.length > bestRun.opts.length)) bestRun = { opts, s, e };
    }
    if (!bestRun) return { options: [], rest: lines };
    return { options: bestRun.opts, rest: [...lines.slice(0, bestRun.s), ...lines.slice(bestRun.e + 1)] };
  }
  const numAt = (t, n) => { const m = t.match(new RegExp('^\\W{0,2}' + n + '(?:[.):]|\\b)\\s*(.*)$')); return m ? m[1] : null; };

  function kindOf(head, body) {
    if (/\b(?:TWO|THREE|FOUR|FIVE)\s+(?:correct\s+)?(?:letters|answers|options|of the)/.test(head) && !/\bWORDS?\b/.test(head)) return 'multi';
    if (/list of headings|correct heading|suitable heading/i.test(head)) return 'match';
    if (/not given/i.test(body) && /\bTRUE\b/i.test(body)) return 'tf';
    if (/not given/i.test(body) && /\bYES\b/i.test(body)) return 'yn';
    if (/correct ending|which (?:paragraph|section|part)|match each|look at the following|list of|may use any letter|classify/i.test(head)) return 'match';
    if (/\bWORDS?\b|NUMBER\b|complete the|label the|answer the questions/i.test(head)) return 'gap';
    if (/correct letter|correct answer|A, ?B,? ?(?:C|or)/i.test(head)) return 'mcq';
    return null;
  }

  function group(g, right) {
    const { from, to } = g, N = to - from + 1, warn = [];
    let lines = g.lines.filter(l => !DROP.test(l.t));
    let first = lines.findIndex(l => { const r = numAt(l.t, from); return r !== null && !/^(?:[-–]|to\b|and\b)/.test(r); });
    const headLines = first < 0 ? lines.slice(0, 6) : lines.slice(0, first);
    const headTxt = headLines.map(l => l.t).join(' '), all = lines.map(l => l.t).join(' ');
    let kind = kindOf(headTxt, all);
    if (!kind) kind = lines.some(l => new RegExp(DOTS).test(l.t)) ? 'gap' : lines.filter(l => /^\(?[A-D][.)]?\s/.test(l.t)).length >= 3 ? 'mcq' : 'gap';
    const roman = kind === 'match' && /heading/i.test(headTxt);
    const out = { kind, from, to, instr: '', options: [], questions: [], leftover: [] };
    const range = Array.from({ length: N }, (_, i) => from + i);

    if (kind === 'gap') {
      /* phần hướng dẫn: các dòng đầu cho tới dòng nói về số từ */
      let cut = 0;
      for (let i = 0; i < Math.min(lines.length, 7); i++) if (/^(?:Complete|Choose|Write|Label|Answer|Use)\b|\bWORDS?\b|for each answer/i.test(lines[i].t) && !new RegExp(DOTS).test(lines[i].t) && (first < 0 || i < first)) { cut = i + 1; while (!/[.?:]$/.test(lines[cut - 1].t) && cut < lines.length && /^[a-z]/.test(lines[cut].t) && (first < 0 || cut < first)) cut++; }
      out.instr = lines.slice(0, cut).map(l => l.t).join(' ');
      let body = lines.slice(cut);
      if (/list of (?:words|phrases)|correct letter|using the list|from the (?:list|box)/i.test(out.instr)) { const o = takeOptions(body, false); out.options = o.options; body = o.rest; }
      const step = pitch(body), rows = []; let prev = null;
      for (const l of body) {
        const startsNum = range.some(n => numAt(l.t, n) !== null && l.t.length > String(n).length + 1);
        const gap = prev && (prev.page !== l.page || l.y0 - prev.y0 > step * 1.45);
        const bullet = /^[•●○▪\-–*]\s/.test(l.t);
        const direct = new RegExp('^\\d{1,3}[.)]?\\s*' + DOTS).test(l.t);
        const wrapped = prev && !/[:?!]$/.test(prev.t) && prev.x1 > right * (/^[a-z,(]/.test(l.t) || (direct && !/\.$/.test(prev.t)) ? .7 : .88) && !(startsNum && !direct && /[.…]$/.test(prev.t));
        if (prev && !bullet && wrapped && !(gap && !/^[a-z.…]/.test(l.t))) rows[rows.length - 1] = joinText(rows.at(-1), l.t);
        else if (gap && rows.length) rows.push('', l.t); else rows.push(l.t);
        prev = l;
      }
      let text = rows.join('\n'); const lost = [];
      for (const n of range) {
        const direct = new RegExp('\\(?\\b' + n + '\\b\\)?[.:]?\\s*' + DOTS);
        const lead = new RegExp('(^|\\n)\\W{0,2}' + n + '[.)]?\\s+([^\\n{]*?)' + DOTS);
        const leadQ = new RegExp('(^|\\n)\\W{0,2}' + n + '[.)]?\\s+([^\\n{]*\\?)(?=\\n|$)');
        const glued = new RegExp((n === 1 ? '[1lI]' : String(n)) + '\\s*' + DOTS);
        const bare = new RegExp('(^|[\\s(])' + n + '(?=[\\s.,;:)]|$)\\)?');
        if (direct.test(text)) text = text.replace(direct, '{' + n + '} ');
        else if (lead.test(text)) text = text.replace(lead, '$1$2{' + n + '} ');
        else if (glued.test(text)) text = text.replace(glued, ' {' + n + '} ');
        else if (leadQ.test(text)) text = text.replace(leadQ, '$1$2 {' + n + '}');
        else if (bare.test(text)) text = text.replace(bare, '$1{' + n + '}');
        else lost.push(n);
      }
      for (const n of lost) {
        /* số câu bị đọc sai: dùng chỗ chấm còn trống nằm giữa hai câu bên cạnh */
        const a = text.indexOf('{' + (n - 1) + '}'), b = text.indexOf('{' + (n + 1) + '}'), s = a < 0 ? 0 : a + String(n - 1).length + 2;
        const mid = text.slice(s, b < 0 ? undefined : b), m = mid.match(new RegExp(DOTS));
        if (m && (a >= 0 || n === from)) { text = text.slice(0, s + m.index) + '{' + n + '} ' + text.slice(s + m.index + m[0].length); warn.push(`Số câu ${n} bị mờ, web đoán vị trí theo chỗ chấm`); }
        else { text += '\n{' + n + '}'; warn.push(`Chưa tìm thấy chỗ trống của câu ${n}, đang để ở cuối phần này`); }
      }
      /* dấu chấm bị máy đọc thành chữ: "cccc.oe" */
      text = text.replace(/(\{\d+\}) ?([ceoinsvu.,]{5,})(?=\s|$)/g, (s, a, w) => /[.,]\w|(.)\1\1/.test(w) || w.length > 9 ? a : s);
      out.text = text.replace(/(?:[.…] ?){4,}/g, '').replace(/ +([.,;:])(?!\.)/g, '$1').replace(/[ ]{2,}/g, ' ').replace(/ +\n/g, '\n').trim();
      out.questions = range.map(n => ({ n, a: '' }));
    } else if (kind === 'multi') {
      const o = takeOptions(lines, false); out.options = o.options;
      out.instr = o.rest.map(l => l.t).join(' ').replace(new RegExp('\\b' + from + '\\b\\s*(?:[-–&]|and)?\\s*' + to + '?\\b'), '').trim();
      out.questions = range.map(n => ({ n, a: '' }));
      if (o.options.length < 3) warn.push('Chưa đọc đủ các lựa chọn');
    } else {
      let head = headLines, body = first < 0 ? [] : lines.slice(first);
      if (kind === 'match') {
        let o = takeOptions(head, roman); head = o.rest; out.options = o.options;
        if (!o.options.length) { o = takeOptions(body, roman); if (o.options.length >= 2) { out.options = o.options; body = o.rest; } }
        const span = headTxt.match(/\b([A-Z])\s*[-–—]\s*([A-Z])\b/);
        if (!out.options.length && span) out.options = LETTERS.slice(LETTERS.indexOf(span[1]), LETTERS.indexOf(span[2]) + 1).map(() => '');
        if (!out.options.length) warn.push('Chưa đọc được danh sách lựa chọn');
      }
      out.instr = head.map(l => l.t).filter(t => !/^(?:TRUE|FALSE|YES|NO|NOT GIVEN)\b/i.test(t) && !/\bif (?:the (?:statement|information)|it is impossible|there is no)/i.test(t) && !/^List of \w+$/i.test(t)).join(' ');
      const qs = Object.fromEntries(range.map(n => [n, []])); let cur = null, end = body.length;
      for (let i = 0; i < body.length; i++) {
        const l = body[i];
        const n = range.find(n => n > (cur ?? from - 1) && n <= (cur ?? from - 1) + 3 && numAt(l.t, n) !== null);
        if (n !== undefined) { cur = n; qs[n].push({ ...l, t: numAt(l.t, n) }); continue; }
        /* bài đọc nằm ngay sau phần nối tiêu đề */
        if (roman && cur !== null && cur === to) { end = i; break; }
        if (cur !== null && !/^List of [\w ]+$/i.test(l.t)) qs[cur].push(l);
      }
      if (roman) out.leftover = body.slice(end);
      out.questions = range.map(n => {
        let ls = qs[n].filter(l => l.t);
        const q = { n, q: '', a: '' };
        if (!ls.length) { warn.push(`Chưa đọc được câu ${n}`); if (kind === 'mcq') q.options = ['', '', '', '']; return q; }
        if (kind === 'mcq') { const o = takeOptions(ls, false); q.options = o.options; ls = o.rest; if (o.options.length < 3) { warn.push(`Câu ${n} chưa đọc đủ lựa chọn`); while (q.options.length < 4) q.options.push(''); } }
        q.q = ls.reduce((a, l) => joinText(a, l.t), '').replace(new RegExp('\\s*' + DOTS + '\\s*$'), ' …').trim();
        return q;
      });
    }
    out.warn = warn; return out;
  }

  /* "14 iii", "21 A 22 B", "25. fifty"… Trả về {14:'iii', …}. nums: các số câu có trong bài */
  function parseKey(text, nums) {
    const known = new Set(nums), out = {};
    for (const raw of String(text).replace(/\t/g, ' ').split(/\n|;/)) {
      const line = clean(raw); let cur = null;
      const pair = line.match(/^(\d{1,3})\s*(?:&|and|,|[-–])\s*(\d{1,3})\s*[.):]?\s+(.*)$/i);
      if (pair && known.has(+pair[1]) && known.has(+pair[2])) { const v = pair[3].match(/\b[A-K]\b/g) || []; for (let n = +pair[1], i = 0; n <= +pair[2]; n++, i++) if (v[i]) out[n] = v[i]; continue; }
      for (const w of line.replace(/(^|\s)(\d{1,3})([A-K]|[ivx]+)(?=\s|$)/g, '$1$2 $3').split(' ')) {
        const m = w.match(/^\(?(\d{1,3})(?:[.):]+(.*)|-)?$/), n = m && +m[1];
        if (m && known.has(n) && !(n in out) && (cur === null || out[cur])) { cur = n; out[n] = m[2] || ''; }
        else if (cur !== null) out[cur] = (out[cur] + ' ' + w).trim();
      }
    }
    for (const n in out) if (!(out[n] = out[n].replace(/^[-–:.]\s*/, '').trim())) delete out[n];
    return out;
  }
  function normAnswer(a, g) {
    a = clean(String(a ?? ''));
    if (g.kind === 'tf' || g.kind === 'yn') {
      const u = a.toUpperCase().replace(/[^A-Z]/g, '');
      if (/^(NG|NOTGIVEN)$/.test(u)) return 'NOT GIVEN';
      if (g.kind === 'tf') return /^T(RUE)?$/.test(u) ? 'TRUE' : /^F(ALSE)?$/.test(u) ? 'FALSE' : '';
      return /^Y(ES)?$/.test(u) ? 'YES' : /^NO?$/.test(u) ? 'NO' : '';
    }
    if (g.kind === 'match' && g.roman) { const k = a.toLowerCase().replace(/\W/g, ''); return ROMAN.includes(k) ? k : ''; }
    if (g.kind !== 'gap' || g.options.length) { const m = a.match(/^\W*([A-Za-z])(?:\W|$)/); return m ? m[1].toUpperCase() : ''; }
    return a;
  }
  function applyKey(ex, key) {
    let n = 0;
    for (const p of ex.parts) for (const g of p.groups) for (const q of g.questions) if (key[q.n]) { const v = normAnswer(key[q.n], g); if (v) { q.a = v; n++; } }
    return n;
  }
  /* Trang đáp án của sách có nhiều đề, số câu lặp lại 1–40 cho từng đề và kĩ năng.
     Tách thành từng phần: {label, key}. Phần mới bắt đầu khi có tiêu đề mới hoặc số câu bị lặp. */
  function keySections(texts) {
    const out = []; let test = '', skill = '', cur = null;
    const open = () => { cur = { label: [test, skill].filter(Boolean).join(', '), key: {} }; out.push(cur); };
    const put = (n, v) => { v = v.replace(/^[-–:.]\s*/, '').trim(); if (!v || n < 1 || n > 40 || v.split(' ').length > 7) return; /* câu dài là câu hỏi, không phải đáp án */ if (!cur || cur.key[n]) open(); cur.key[n] = v; };
    for (const raw of texts) {
      const line = clean(raw); let m;
      if (/^\d/.test(line) || /^\(\d/.test(line)) {
        if ((m = line.match(/^(\d{1,2})\s*(?:&|and|,|[-–])\s*(\d{1,2})\b\s*(?:in either order,?|\(?in any order\)?)?\s*[.):]?\s*(.*)$/i)) && +m[2] > +m[1] && +m[2] - m[1] < 4) { const v = m[3].match(/\b[A-K]\b/g) || []; for (let n = +m[1], i = 0; n <= +m[2]; n++, i++) if (v[i]) put(n, v[i]); continue; }
        let n = 0, v = '';
        for (const w of line.replace(/(^|\s)(\d{1,2})([A-K]|[ivx]+)(?=\s|$)/g, '$1$2 $3').split(' ')) {
          const k = w.match(/^\(?(\d{1,2})[.):]*$/);
          if (k && +k[1] >= 1 && +k[1] <= 40 && (!n || (v && +k[1] > n))) { if (n) put(n, v); n = +k[1]; v = ''; } else v += ' ' + w;
        }
        if (n) put(n, v); continue;
      }
      const t = line.match(/\btest\s*(\d)\b/i), k = line.match(/\b(listening|reading)\b/i);
      if (line.length < 60 && (t || k)) {
        const nt = t ? 'Test ' + t[1] : test, nk = k ? k[1][0].toUpperCase() + k[1].slice(1).toLowerCase() : t && nt !== test ? '' : skill;
        if (nt !== test || nk !== skill) { test = nt; skill = nk; cur = null; }
      }
    }
    return out;
  }
  /* chọn các phần đáp án khớp với bài đang tạo, khớp nhất đứng trước */
  function matchKey(ex, texts) {
    const qs = ex.parts.flatMap(p => p.groups.flatMap(g => g.questions.map(q => ({ n: q.n, g }))));
    const ds = keySections(texts).map(s => {
      let diem = 0, cau = 0;
      for (const { n, g } of qs) { const v = s.key[n] && normAnswer(s.key[n], g); if (!v) continue; cau++; diem += g.kind === 'gap' && !g.options.length && /^(?:[A-K]|[ivx]+|TRUE|FALSE|YES|NO|NOT GIVEN)$/.test(v) ? .2 : 1; }
      return { ...s, cau, diem };
    }).filter(s => s.diem >= Math.max(1, qs.length * .3)).sort((a, b) => b.diem - a.diem);
    return ds.filter(s => s.diem >= ds[0].diem * .6).slice(0, 8);
  }
  const numbers = ex => ex.parts.flatMap(p => p.groups.flatMap(g => g.questions.map(q => q.n)));

  function parse(input) {
    const lines = strip(input.map(l => ({ ...l, t: clean(l.t) })));
    const parts = []; let part = null, grp = null, keyLines = null;
    const newPart = () => { part = { pass: [], groups: [], n: 0 }; parts.push(part); grp = null; };
    newPart();
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]; let m;
      const seen = parts.some(p => p.groups.length);
      if (!keyLines && seen && KEY.test(l.t) && !/^\W*[a-z]/.test(l.t) && !/\.$/.test(l.t)) { keyLines = []; continue; }
      if (keyLines) { keyLines.push(l.t); continue; }
      if ((m = l.t.match(PASSAGE)) || (m = l.t.match(PART))) {
        if (part.groups.length && +m[1] !== part.n) newPart();
        else if (!part.groups.length && part.pass.length < 12) part.pass = [];
        part.n = +m[1]; const rest = l.t.slice(m[0].length).trim(); if (!rest) continue; l.t = rest;
      }
      if ((m = l.t.match(GROUP)) && !/based on|which are/i.test(l.t) && (m[2] || !m[3])) {
        const from = +m[1], to = +(m[2] || m[1]);
        if (to >= from && to - from < 20) {
          /* tiêu đề lặp lại ở trang sau thì vẫn là nhóm cũ */
          if (grp && grp.from === from && grp.to === to) continue;
          const outer = grp && from >= grp.from && to <= grp.to;
          grp = { from, to, lines: [] }; if (outer) part.groups.pop(); part.groups.push(grp);
          if (m[3]) grp.lines.push({ ...l, t: m[3] });
          continue;
        }
      }
      (grp ? grp.lines : part.pass).push(l);
    }
    const right = pct(lines.map(l => l.x1), .85);
    const ex = { v: 1, title: '', parts: [] }, warn = [];
    for (const p of parts) {
      const groups = p.groups.map(g => group(g, right)), extra = groups.flatMap(g => g.leftover);
      const pass = passage(p.pass.concat(extra));
      if (!groups.length && !pass.text) continue;
      groups.forEach(g => { delete g.leftover; g.roman = g.kind === 'match' && /heading/i.test(g.instr); g.warn.forEach(w => warn.push(w)); });
      ex.parts.push({ title: pass.title, text: pass.text, groups });
    }
    ex.title = ex.parts.map(p => p.title).filter(Boolean)[0] || '';
    if (keyLines) applyKey(ex, parseKey(keyLines.join('\n'), numbers(ex)));
    ex.parts.forEach(p => p.groups.forEach(g => delete g.from && delete g.to));
    return { ex, warn, hasKey: !!keyLines };
  }

  const api = { parse, parseKey, matchKey, applyKey, normAnswer, numbers, KINDS, LETTERS, ROMAN };
  if (typeof module !== 'undefined') module.exports = api; else root.TaoBaiParser = api;
})(this);
