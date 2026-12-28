/* ============================================================================
   EQUITYCRAFT STUDIO — Publication PDF Print, Pure-JS Offline .DOCX Exporter
   & JSON Workspace Backup
   - Real Word/Google Docs (.docx) OOXML exporter with headings, bold/italic,
     navy financial tables, dark news cards, and Glossary — 100% offline!
   - Publication Print / Save-as-PDF with Cover Page, Dotted-Leader TOC,
     and clean page breaks matching both Jayabaya Research PDFs.
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  /* --------------------------------------------------------------------------
     1. PUBLICATION PRINT / SAVE-AS-PDF
     -------------------------------------------------------------------------- */
  App.printPublication = async function (kind) {
    const issue = App.getActiveIssue();
    if (!issue) return;
    const mount = document.getElementById('printPublicationMount');
    if (!mount) return;
    App.toast('Preparing publication layout for Print / PDF...');
    if (kind !== 'technicals' && App.syncEmbeddedChartsInIssue) {
      await App.syncEmbeddedChartsInIssue(issue);
    }
    const html =
      kind === 'technicals'
        ? await App.compileFullTechnicalsPreviewHtml(issue, true)
        : App.compileFullReportPreviewHtml(issue, true);
    mount.innerHTML = html;
    setTimeout(() => {
      window.print();
    }, 180);
  };

  /* --------------------------------------------------------------------------
     2. PURE-JS ZIP WRITER & OOXML .DOCX EXPORTER
     -------------------------------------------------------------------------- */
  const crcTable = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipBlob(files, mimeType) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    files.forEach((file) => {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = typeof file.content === 'string' ? encoder.encode(file.content) : file.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const lh = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(lh, 30).set(nameBytes);
      localParts.push(new Uint8Array(lh), dataBytes);

      const ch = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(ch, 46).set(nameBytes);
      centralParts.push(new Uint8Array(ch));
      offset += 30 + nameBytes.length + size;
    });

    let centralSize = 0;
    centralParts.forEach((p) => (centralSize += p.length));
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], {
      type: mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  function xmlEsc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function wRun(text, opts) {
    if (!text) return '';
    const o = opts || {};
    let rPr = '<w:rPr><w:rFonts w:ascii="Lusitana" w:hAnsi="Lusitana" w:cs="Lusitana"/>';
    if (o.bold) rPr += '<w:b/>';
    if (o.italic) rPr += '<w:i/>';
    if (o.size) rPr += `<w:sz w:val="${o.size}"/>`;
    if (o.color) rPr += `<w:color w:val="${o.color}"/>`;
    rPr += '</w:rPr>';
    return `<w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>`;
  }

  function wPara(runsXml, opts) {
    const o = opts || {};
    let pPr = '<w:pPr>';
    if (o.align) pPr += `<w:jc w:val="${o.align}"/>`;
    if (o.pageBreakBefore) pPr += '<w:pageBreakBefore/>';
    if (o.spaceBefore || o.spaceAfter) {
      pPr += `<w:spacing w:before="${o.spaceBefore || 0}" w:after="${o.spaceAfter || 120}" w:line="276" w:lineRule="auto"/>`;
    } else {
      pPr += '<w:spacing w:after="140" w:line="276" w:lineRule="auto"/>';
    }
    if (o.shade) pPr += `<w:shd w:val="clear" w:color="auto" w:fill="${o.shade}"/>`;
    pPr += '</w:pPr>';
    return `<w:p>${pPr}${runsXml}</w:p>`;
  }

  function dataUrlToBytes(dataUrl) {
    const m = String(dataUrl || '').match(/^data:(image\/(?:png|jpeg|jpg));base64,(.+)$/i);
    if (!m) return null;
    const ext = /png/i.test(m[1]) ? 'png' : 'jpeg';
    const bin = atob(m[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { ext, bytes };
  }

  function htmlNodeToDocxBlocks(html, mediaCollector) {
    const wrap = document.createElement('div');
    wrap.innerHTML = html || '';
    const blocks = [];

    function extractInlineRuns(node, style) {
      const st = Object.assign({ bold: false, italic: false }, style);
      let out = '';
      node.childNodes.forEach((ch) => {
        if (ch.nodeType === 3) {
          if (ch.nodeValue) out += wRun(ch.nodeValue, st);
        } else if (ch.nodeType === 1) {
          const tag = ch.tagName.toUpperCase();
          if (tag === 'STRONG' || tag === 'B') out += extractInlineRuns(ch, Object.assign({}, st, { bold: true }));
          else if (tag === 'EM' || tag === 'I') out += extractInlineRuns(ch, Object.assign({}, st, { italic: true }));
          else if (tag === 'BR') out += '<w:r><w:br/></w:r>';
          else out += extractInlineRuns(ch, st);
        }
      });
      return out;
    }

    function walk(el) {
      Array.from(el.children).forEach((child) => {
        const tag = child.tagName.toUpperCase();
        if (tag === 'H1') {
          blocks.push(wPara(wRun(child.textContent.trim(), { bold: true, size: 32, color: '1F335C' }), { spaceBefore: 240, spaceAfter: 120 }));
        } else if (tag === 'H2') {
          blocks.push(wPara(wRun(child.textContent.trim(), { bold: true, size: 26, color: '1F335C' }), { spaceBefore: 200, spaceAfter: 100 }));
        } else if (tag === 'H3') {
          blocks.push(wPara(wRun(child.textContent.trim(), { bold: true, size: 23, color: '111827' }), { spaceBefore: 160, spaceAfter: 80 }));
        } else if (tag === 'P' || tag === 'BLOCKQUOTE') {
          const runs = extractInlineRuns(child, { size: 22 });
          if (runs) blocks.push(wPara(runs, { align: 'both' }));
        } else if (tag === 'UL' || tag === 'OL') {
          Array.from(child.querySelectorAll('li')).forEach((li, idx) => {
            const prefix = tag === 'OL' ? `${idx + 1}. ` : '• ';
            blocks.push(wPara(wRun(prefix, { bold: true, size: 22 }) + extractInlineRuns(li, { size: 22 }), { spaceAfter: 80 }));
          });
        } else if (tag === 'TABLE') {
          const trs = Array.from(child.querySelectorAll('tr'));
          let tblXml =
            '<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders>' +
            '<w:top w:val="single" w:sz="4" w:color="6B7280"/><w:bottom w:val="single" w:sz="4" w:color="6B7280"/>' +
            '<w:left w:val="single" w:sz="4" w:color="6B7280"/><w:right w:val="single" w:sz="4" w:color="6B7280"/>' +
            '<w:insideH w:val="single" w:sz="4" w:color="9CA3AF"/><w:insideV w:val="single" w:sz="4" w:color="9CA3AF"/>' +
            '</w:tblBorders></w:tblPr>';
          trs.forEach((tr) => {
            const isHdr = tr.classList.contains('er-tbl-group-row') || tr.parentElement.tagName === 'THEAD';
            tblXml += '<w:tr>';
            Array.from(tr.children).forEach((cell) => {
              const fill = isHdr ? '232C67' : 'FFFFFF';
              const col = isHdr ? 'FFFFFF' : '111827';
              tblXml += `<w:tc><w:tcPr><w:shd w:val="clear" w:color="auto" w:fill="${fill}"/></w:tcPr>${wPara(
                wRun(cell.textContent.trim(), { bold: isHdr, size: 19, color: col }),
                { align: 'center', spaceAfter: 40 }
              )}</w:tc>`;
            });
            tblXml += '</w:tr>';
          });
          tblXml += '</w:tbl>';
          blocks.push(tblXml);
        } else if (child.classList.contains('er-news-terminal-card')) {
          const hl = child.querySelector('.er-news-terminal-headline');
          const sub = child.querySelector('.er-news-terminal-sub');
          if (hl) blocks.push(wPara(wRun(hl.textContent.trim(), { bold: true, size: 24, color: 'FFFFFF' }), { shade: '171A1F', spaceBefore: 160, spaceAfter: 60 }));
          if (sub) blocks.push(wPara(wRun(sub.textContent.trim(), { italic: true, size: 18, color: 'CBD5E1' }), { shade: '171A1F', spaceAfter: 60 }));
          child.querySelectorAll('li').forEach((li) => {
            blocks.push(wPara(wRun('• ' + li.textContent.trim(), { size: 20, color: 'F59E0B' }), { shade: '171A1F', spaceAfter: 60 }));
          });
        } else if (tag === 'FIGURE' || child.classList.contains('er-doc-figure')) {
          const tbl = child.querySelector('table');
          if (tbl) {
            walk(child);
          } else {
            const img = child.querySelector('img');
            const cap = child.querySelector('figcaption, .er-doc-figcaption');
            if (img && img.src) {
              const imgData = dataUrlToBytes(img.src);
              if (imgData) {
                const idx = mediaCollector.length + 1;
                const rId = 'rIdImg' + idx;
                const fileName = `word/media/image${idx}.${imgData.ext}`;
                mediaCollector.push({ rId, fileName, ext: imgData.ext, bytes: imgData.bytes });
                const cx = 5600000;
                const cy = 2900000;
                blocks.push(
                  `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${idx}" name="Figure ${idx}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${idx}" name="img${idx}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
                );
              }
            }
            if (cap && cap.textContent.trim()) {
              blocks.push(wPara(wRun(cap.textContent.trim(), { italic: true, size: 19, color: '475569' }), { align: 'center', spaceAfter: 160 }));
            }
          }
        } else if (tag === 'DIV') {
          walk(child);
        }
      });
    }

    walk(wrap);
    return blocks;
  }

  App.exportPublicationDocx = async function (kind) {
    const issue = App.getActiveIssue();
    if (!issue) return;
    App.toast('Generating .DOCX file...');
    if (kind !== 'technicals' && App.syncEmbeddedChartsInIssue) {
      await App.syncEmbeddedChartsInIssue(issue);
    }
    const media = [];
    const bodyBlocks = [];

    if (kind === 'technicals') {
      const cov = issue.technicalsCover || {};
      bodyBlocks.push(wPara(wRun(cov.kicker || issue.period || '', { italic: true, size: 32, color: '334155' }), { spaceBefore: 1200, spaceAfter: 120 }));
      bodyBlocks.push(wPara(wRun(cov.title || 'Technical Projections', { bold: true, size: 52, color: '111827' }), { spaceAfter: 180 }));
      bodyBlocks.push(wPara(wRun(cov.disclaimer || 'Created for educational purposes and Not Financial Advice', { bold: true, size: 28, color: '9F242C' }), { spaceAfter: 400 }));

      for (const a of issue.technicalsAssets || []) {
        bodyBlocks.push(wPara(wRun(`${a.name} (${a.ticker})`, { bold: true, size: 34, color: '1F335C' }), { pageBreakBefore: true, spaceAfter: 120 }));
        const flat = await App.renderAnnotatedAssetChart(a);
        const compiled = App.buildAssetCompiledHtml(a, flat).replace(/<h1>[\s\S]*?<\/h1>/i, '');
        bodyBlocks.push(...htmlNodeToDocxBlocks(compiled, media));
      }
    } else {
      const cov = issue.reportCover || {};
      bodyBlocks.push(wPara(wRun(cov.kicker || 'Equity Research', { italic: true, size: 32, color: '475569' }), { spaceBefore: 1200, spaceAfter: 120 }));
      bodyBlocks.push(wPara(wRun(cov.title || issue.title || 'Equity Research', { bold: true, size: 52, color: '1F335C' }), { spaceAfter: 160 }));
      bodyBlocks.push(wPara(wRun(cov.subtitle || App.state.settings.researchGroup || 'Jayabaya Research Group', { bold: true, size: 28, color: '64748B' }), { spaceAfter: 400 }));

      (issue.reportSections || []).forEach((sec) => {
        bodyBlocks.push(wPara(wRun('', {}), { pageBreakBefore: true, spaceAfter: 0 }));
        bodyBlocks.push(...htmlNodeToDocxBlocks(sec.htmlContent || '', media));
      });
    }

    // Append Glossary
    bodyBlocks.push(wPara(wRun('', {}), { pageBreakBefore: true, spaceAfter: 0 }));
    bodyBlocks.push(...htmlNodeToDocxBlocks(App.buildGlossaryHtml(), media));

    const documentXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<w:body>${bodyBlocks.join('')}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1152" w:bottom="1080" w:left="1152"/></w:sectPr></w:body></w:document>`;

    const docRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      media
        .map(
          (m) =>
            `<Relationship Id="${m.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.fileName.replace(
              /^word\//,
              ''
            )}"/>`
        )
        .join('') +
      `</Relationships>`;

    const contentTypesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Default Extension="png" ContentType="image/png"/>` +
      `<Default Extension="jpeg" ContentType="image/jpeg"/>` +
      `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
      `</Types>`;

    const rootRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
      `</Relationships>`;

    const files = [
      { name: '[Content_Types].xml', content: contentTypesXml },
      { name: '_rels/.rels', content: rootRelsXml },
      { name: 'word/document.xml', content: documentXml },
      { name: 'word/_rels/document.xml.rels', content: docRelsXml },
      ...media.map((m) => ({ name: m.fileName, content: m.bytes }))
    ];

    const blob = buildZipBlob(files);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (issue.title || 'Equity_Research').replace(/[^a-z0-9_-]+/gi, '_');
    a.href = url;
    a.download = `${slug}_${kind === 'technicals' ? 'Technical_Projections' : 'Equity_Report'}.docx`;
    a.click();
    URL.revokeObjectURL(url);
    App.toast('Exported .DOCX successfully!');
  };

  /* --------------------------------------------------------------------------
     3. JSON BACKUP DOWNLOAD
     -------------------------------------------------------------------------- */
  App.exportJsonBackup = function () {
    const blob = new Blob([JSON.stringify(App.state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EquityCraft_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    App.toast('Downloaded JSON workspace backup');
  };
})(window.EquityApp);
