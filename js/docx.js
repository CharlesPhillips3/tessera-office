/* Minimal, dependency-light .docx writer: HTML element -> WordprocessingML (uses JSZip) */
(() => {
const x = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = c => {
  if (!c) return null; c = c.trim();
  if (c[0] === '#') { let h = c.slice(1); if (h.length === 3) h = h.split('').map(z => z + z).join(''); return h.slice(0, 6).toUpperCase(); }
  const m = c.match(/rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,/]+([\d.]+))?/); if (!m) return null;
  if (m[4] !== undefined && +m[4] === 0) return null;
  return [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
};
const sizeHalfPts = v => { if (!v) return null; const n = parseFloat(v); if (isNaN(n)) return null; if (/pt/.test(v)) return Math.round(n * 2); if (/px/.test(v)) return Math.round(n * .75 * 2); if (/em|rem/.test(v)) return Math.round(n * 12 * 2); return null; };

T.buildDocx = async (root, opts = {}) => {
  const JSZip = await T.lib('jszip');
  const media = []; let imgN = 0;
  const rpr = f => [f.font && `<w:rFonts w:ascii="${x(f.font)}" w:hAnsi="${x(f.font)}"/>`, f.b && '<w:b/>', f.i && '<w:i/>', f.s && '<w:strike/>', f.u && '<w:u w:val="single"/>', f.color && `<w:color w:val="${f.color}"/>`, f.sz && `<w:sz w:val="${f.sz}"/>`, f.hl && `<w:shd w:val="clear" w:color="auto" w:fill="${f.hl}"/>`, f.va && `<w:vertAlign w:val="${f.va}"/>`].filter(Boolean).join('');
  const styleFmt = (el, f) => {
    const st = el.style || {}; const g = { ...f };
    const t = el.tagName;
    if (t === 'B' || t === 'STRONG' || st.fontWeight === 'bold' || +st.fontWeight >= 600) g.b = true;
    if (t === 'I' || t === 'EM' || st.fontStyle === 'italic') g.i = true;
    if (t === 'U' || /underline/.test(st.textDecoration || st.textDecorationLine || '')) g.u = true;
    if (t === 'S' || t === 'STRIKE' || t === 'DEL' || /line-through/.test(st.textDecoration || '')) g.s = true;
    if (t === 'SUB') g.va = 'subscript'; if (t === 'SUP') g.va = 'superscript';
    if (t === 'A') { g.u = true; g.color = '2B4BD6'; }
    if (t === 'MARK') g.hl = 'FFE86B';
    if (t === 'CODE') g.font = 'Consolas';
    if (st.color) g.color = hex(st.color) || g.color;
    if (el.getAttribute && el.getAttribute('color')) g.color = hex(el.getAttribute('color')) || g.color;
    if (st.backgroundColor) g.hl = hex(st.backgroundColor) || g.hl;
    if (st.fontSize) g.sz = sizeHalfPts(st.fontSize) || g.sz;
    if (st.fontFamily) g.font = st.fontFamily.split(',')[0].replace(/['"]/g, '').trim();
    return g;
  };
  const imgRun = el => {
    const src = el.getAttribute('src') || ''; const m = src.match(/^data:image\/(png|jpe?g|gif);base64,(.*)$/);
    if (!m) return '';
    imgN++; const ext = m[1] === 'jpg' ? 'jpeg' : m[1]; const name = `image${imgN}.${ext}`;
    media.push({ name, b64: m[2], id: 'rIdImg' + imgN });
    let w = el.width || el.naturalWidth || 400, h = el.height || el.naturalHeight || 300;
    if (w > 624) { h = h * 624 / w; w = 624; }
    const cx = Math.round(w * 9525), cy = Math.round(h * 9525);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${imgN}" name="Picture ${imgN}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${imgN}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${imgN}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };
  const cmtMap = new Map(); const cmtList = (opts.comments || []); const cmtOpen = new Set(), cmtLast = new Map();
  const cmtId = id => { if (!cmtList.some(c => c.id === id)) return null; if (!cmtMap.has(id)) cmtMap.set(id, cmtMap.size); return cmtMap.get(id); };
  const runs = (node, f, pre) => {
    let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === 3) {
        let t = n.nodeValue; if (!pre) t = t.replace(/\s+/g, ' ');
        if (!t) continue;
        if (pre) { t.split('\n').forEach((line, i) => { if (i) out += '<w:r><w:br/></w:r>'; if (line) out += `<w:r><w:rPr>${rpr(f)}</w:rPr><w:t xml:space="preserve">${x(line)}</w:t></w:r>`; }); }
        else out += `<w:r><w:rPr>${rpr(f)}</w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
      } else if (n.nodeType === 1) {
        const t = n.tagName;
        if (t === 'BR') out += '<w:r><w:br/></w:r>';
        else if (t === 'IMG') out += imgRun(n);
        else if (/^(UL|OL|TABLE|P|DIV|H[1-6]|BLOCKQUOTE|PRE|LI|HR)$/.test(t)) { /* nested block inside inline context: flatten text */ out += runs(n, styleFmt(n, f), pre); }
        else if (t === 'INPUT' && n.type === 'checkbox') out += `<w:r><w:t xml:space="preserve">${n.checked ? '☑ ' : '☐ '}</w:t></w:r>`;
        else if (t === 'SPAN' && n.classList.contains('cmt') && cmtId(n.dataset.c) != null) { const cid = cmtId(n.dataset.c), first = !cmtOpen.has(cid), last = n === cmtLast.get(n.dataset.c); cmtOpen.add(cid); out += `${first ? `<w:commentRangeStart w:id="${cid}"/>` : ''}${runs(n, styleFmt(n, f), pre)}${last ? `<w:commentRangeEnd w:id="${cid}"/><w:r><w:commentReference w:id="${cid}"/></w:r>` : ''}`; }
        else out += runs(n, styleFmt(n, f), pre || t === 'PRE' || t === 'CODE' && false);
      }
    }
    return out;
  };
  const align = el => { const a = (el.style && el.style.textAlign) || (el.getAttribute && el.getAttribute('align')) || ''; const m = { center: 'center', right: 'right', justify: 'both', left: 'left' }[a]; return m ? `<w:jc w:val="${m}"/>` : ''; };
  const para = (el, style, extra = '', f = {}) => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra}${align(el)}</w:pPr>${runs(el, styleFmt(el, f), el.tagName === 'PRE')}</w:p>`;
  const blocks = (node, depth = 0) => {
    let out = ''; let inline = null;
    const flush = () => { if (inline && inline.textContent.trim() || inline && inline.querySelector('img')) out += para(inline, ''); inline = null; };
    for (const n of node.childNodes) {
      const t = n.nodeType === 1 ? n.tagName : null;
      if (n.nodeType === 3 || (t && !/^(UL|OL|TABLE|P|DIV|H[1-6]|BLOCKQUOTE|PRE|HR|SECTION|ARTICLE|HEADER|FOOTER|FIGURE)$/.test(t))) {
        if (n.nodeType === 3 && !n.nodeValue.trim() && !inline) continue;
        inline ||= document.createElement('p'); inline.appendChild(n.cloneNode(true)); continue;
      }
      if (!t) continue; flush();
      if (/^H[1-6]$/.test(t)) out += para(n, 'Heading' + Math.min(+t[1], 4));
      else if (t === 'P') out += para(n, '');
      else if (t === 'BLOCKQUOTE') out += para(n, 'Quote');
      else if (t === 'PRE') out += para(n, 'Code');
      else if (t === 'HR') out += n.classList.contains('pb') ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="999999"/></w:pBdr></w:pPr></w:p>';
      else if (t === 'UL' || t === 'OL') out += list(n, depth);
      else if (t === 'TABLE') out += table(n);
      else if (t === 'DIV' && n.classList.contains('todo')) out += para(n, '');
      else out += blocks(n, depth) || (n.textContent.trim() ? para(n, '') : '');
    }
    flush(); return out;
  };
  const list = (ul, depth) => {
    let out = ''; const num = ul.tagName === 'OL' ? 2 : 1;
    for (const li of ul.children) {
      if (li.tagName === 'UL' || li.tagName === 'OL') { out += list(li, depth + 1); continue; }
      if (li.tagName !== 'LI') continue;
      const own = li.cloneNode(true); own.querySelectorAll('ul,ol').forEach(z => z.remove());
      out += para(own, 'ListParagraph', `<w:numPr><w:ilvl w:val="${Math.min(depth, 8)}"/><w:numId w:val="${num}"/></w:numPr>`);
      li.querySelectorAll(':scope > ul, :scope > ol').forEach(sub => out += list(sub, depth + 1));
    }
    return out;
  };
  const table = tb => {
    const rows = [...tb.rows]; if (!rows.length) return '';
    const cols = Math.max(...rows.map(r => r.cells.length)); const w = Math.floor(9360 / cols);
    const b = '<w:top w:val="single" w:sz="4" w:color="999999"/><w:left w:val="single" w:sz="4" w:color="999999"/><w:bottom w:val="single" w:sz="4" w:color="999999"/><w:right w:val="single" w:sz="4" w:color="999999"/><w:insideH w:val="single" w:sz="4" w:color="999999"/><w:insideV w:val="single" w:sz="4" w:color="999999"/>';
    return `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${b}</w:tblBorders></w:tblPr><w:tblGrid>${'<w:gridCol w:w="' + w + '"/>'.repeat(cols)}</w:tblGrid>${rows.map(r => `<w:tr>${[...r.cells].map(c => { const bg = hex(c.style.backgroundColor); const inner = blocks(c) || '<w:p/>'; return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${c.colSpan > 1 ? `<w:gridSpan w:val="${c.colSpan}"/>` : ''}${bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>` : ''}</w:tcPr>${c.tagName === 'TH' ? inner.replace(/<w:rPr>/g, '<w:rPr><w:b/>') : inner}</w:tc>`; }).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`;
  };
  root.querySelectorAll('span.cmt').forEach(sp => cmtLast.set(sp.dataset.c, sp));
  const body = blocks(root) || '<w:p/>';
  const land = opts.orient === 'landscape'; const mar = Math.round((opts.marginIn || 1) * 1440);
  const paper = { letter: [12240, 15840], a4: [11906, 16838], legal: [12240, 20160] }[opts.paper || 'letter'] || [12240, 15840];
  const pw = land ? paper[1] : paper[0], ph = land ? paper[0] : paper[1];
  const pageField = '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>';
  const hfPara = (text, jc, num) => {
    const style = `<w:pStyle w:val="${jc === 'hdr' ? 'Header' : 'Footer'}"/>`, t = text ? `<w:r><w:t xml:space="preserve">${x(text)}</w:t></w:r>` : '';
    if (num === 'right' && text) { const tw = pw - 2 * mar; return `<w:p><w:pPr>${style}<w:tabs><w:tab w:val="center" w:pos="${Math.round(tw / 2)}"/><w:tab w:val="right" w:pos="${tw}"/></w:tabs></w:pPr><w:r><w:tab/></w:r>${t}<w:r><w:tab/></w:r>${pageField}</w:p>`; }
    return `<w:p><w:pPr>${style}<w:jc w:val="${num && !text ? num : 'center'}"/></w:pPr>${t}${num && text ? '<w:r><w:t xml:space="preserve">  ·  </w:t></w:r>' : ''}${num ? pageField : ''}</w:p>`;
  };
  const pn = opts.pageNums || 'none';
  const wantHdr = !!(opts.header || pn === 'top-right'), wantFtr = !!(opts.footer || pn.startsWith('bottom'));
  const hdrXml = wantHdr ? hfPara(opts.header, 'hdr', pn === 'top-right' ? 'right' : '') : '';
  const ftrXml = wantFtr ? hfPara(opts.footer, 'ftr', pn === 'bottom-right' ? 'right' : pn === 'bottom-center' ? 'center' : '') : '';
  const sect = `<w:sectPr>${wantHdr ? '<w:headerReference w:type="default" r:id="rIdHdr"/>' : ''}${wantFtr ? '<w:footerReference w:type="default" r:id="rIdFtr"/>' : ''}${(wantHdr || wantFtr) && opts.firstDiff ? '<w:headerReference w:type="first" r:id="rIdHdr0"/><w:footerReference w:type="first" r:id="rIdFtr0"/>' : ''}<w:pgSz w:w="${pw}" w:h="${ph}"${land ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="${mar}" w:right="${mar}" w:bottom="${mar}" w:left="${mar}" w:header="720" w:footer="720" w:gutter="0"/>${(wantHdr || wantFtr) && opts.firstDiff ? '<w:titlePg/>' : ''}</w:sectPr>`;
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}${sect}</w:body></w:document>`;
  const font = opts.font || 'Source Serif 4';
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="${Math.round((opts.lh || 1.5) / 1.2 * 240)}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Figtree" w:hAnsi="Figtree"/><w:b/><w:sz w:val="44"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:rFonts w:ascii="Figtree" w:hAnsi="Figtree"/><w:b/><w:sz w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="160" w:after="40"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:rFonts w:ascii="Figtree" w:hAnsi="Figtree"/><w:b/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading4"><w:name w:val="heading 4"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="140" w:after="40"/><w:outlineLvl w:val="3"/></w:pPr><w:rPr><w:rFonts w:ascii="Figtree" w:hAnsi="Figtree"/><w:b/><w:i/><w:sz w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Figtree" w:hAnsi="Figtree"/><w:color w:val="555555"/><w:sz w:val="18"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0"/></w:pPr><w:rPr><w:rFonts w:ascii="Figtree" w:hAnsi="Figtree"/><w:color w:val="555555"/><w:sz w:val="18"/></w:rPr></w:style>
<w:style w:type="character" w:styleId="CommentReference"><w:name w:val="annotation reference"/><w:rPr><w:sz w:val="16"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="CommentText"><w:name w:val="annotation text"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="20"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="3F51E0"/></w:pBdr><w:ind w:left="360"/></w:pPr><w:rPr><w:i/><w:color w:val="444444"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="20"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/><w:contextualSpacing/></w:pPr></w:style></w:styles>`;
  const lvls = (fmt) => Array.from({ length: 9 }, (_, i) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt === 'bullet' ? 'bullet' : ['decimal', 'lowerLetter', 'lowerRoman'][i % 3]}"/><w:lvlText w:val="${fmt === 'bullet' ? ['•', '◦', '▪'][i % 3] : '%' + (i + 1) + '.'}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 + i * 360}" w:hanging="360"/></w:pPr></w:lvl>`).join('');
  const numbering = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0">${lvls('bullet')}</w:abstractNum><w:abstractNum w:abstractNumId="1">${lvls('decimal')}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>`;
  const z = new JSZip();
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const extraTypes = [], extraRels = [];
  if (wantHdr) { z.file('word/header1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${W}>${hdrXml}</w:hdr>`); extraTypes.push('<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>'); extraRels.push('<Relationship Id="rIdHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>'); }
  if (wantFtr) { z.file('word/footer1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W}>${ftrXml}</w:ftr>`); extraTypes.push('<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>'); extraRels.push('<Relationship Id="rIdFtr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'); }
  if ((wantHdr || wantFtr) && opts.firstDiff) { z.file('word/header0.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${W}><w:p/></w:hdr>`); z.file('word/footer0.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W}><w:p/></w:ftr>`); extraTypes.push('<Override PartName="/word/header0.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer0.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>'); extraRels.push('<Relationship Id="rIdHdr0" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header0.xml"/><Relationship Id="rIdFtr0" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer0.xml"/>'); }
  if (cmtMap.size) {
    const items = [...cmtMap.entries()].map(([id, n]) => { const c = cmtList.find(k => k.id === id); const d = new Date(c.ts || Date.now()).toISOString().slice(0, 19) + 'Z'; const who = c.author || 'Tessera'; return `<w:comment w:id="${n}" w:author="${x(who)}" w:date="${d}" w:initials="${x(who.slice(0, 2).toUpperCase())}"><w:p><w:pPr><w:pStyle w:val="CommentText"/></w:pPr><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:annotationRef/></w:r><w:r><w:t xml:space="preserve">${x(c.text || '')}</w:t></w:r></w:p></w:comment>`; }).join('');
    z.file('word/comments.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments ${W}>${items}</w:comments>`);
    extraTypes.push('<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/>'); extraRels.push('<Relationship Id="rIdCmt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/>');
  }
  z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${extraTypes.join('')}</Types>`);
  z.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  z.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(opts.title || '')}</dc:title><dc:creator>Tessera Office</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`);
  z.file('word/document.xml', doc);
  z.file('word/styles.xml', styles);
  z.file('word/numbering.xml', numbering);
  z.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>${extraRels.join('')}${media.map(m => `<Relationship Id="${m.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`).join('')}</Relationships>`);
  media.forEach(m => z.file('word/media/' + m.name, m.b64, { base64: true }));
  return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
};
})();
