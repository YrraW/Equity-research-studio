/* ============================================================================
   EQUITYCRAFT STUDIO — Pure-JS Offline Excel (.xlsx) Workbook Reader
   Zero dependencies — uses native browser DecompressionStream('deflate-raw')
   and DOMParser to read real Microsoft Excel (.xlsx) workbooks:
   - Reads all worksheets (multi-sheet workbooks supported!)
   - Resolves xl/sharedStrings.xml & inline strings
   - Preserves Excel Percentage formatting (0.034 -> 3.40%) & Date serials!
   - Converts any worksheet into clean rows ready for Graph & Table Auto-Builder
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  async function inflateRaw(compressedBytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser does not support DecompressionStream for .xlsx files. Please use Chrome/Edge or save as .CSV.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressedBytes);
    writer.close();
    const res = new Response(ds.readable);
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  }

  async function unzipXlsxEntries(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);

    // Locate End of Central Directory (EOCD) signature 0x06054b50 from end
    let eocdPos = -1;
    const minPos = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minPos; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocdPos = i;
        break;
      }
    }
    if (eocdPos < 0) throw new Error('Invalid .xlsx file (not a valid ZIP/OOXML workbook).');

    const totalEntries = dv.getUint16(eocdPos + 10, true);
    const cdOffset = dv.getUint32(eocdPos + 16, true);

    const decoder = new TextDecoder('utf-8');
    const entries = {};
    let pos = cdOffset;

    for (let i = 0; i < totalEntries; i++) {
      if (pos + 46 > bytes.length || dv.getUint32(pos, true) !== 0x02014b50) break;
      const method = dv.getUint16(pos + 10, true);
      const compSize = dv.getUint32(pos + 20, true);
      const nameLen = dv.getUint16(pos + 28, true);
      const extraLen = dv.getUint16(pos + 30, true);
      const commentLen = dv.getUint16(pos + 32, true);
      const localOffset = dv.getUint32(pos + 42, true);

      const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      // Read local header to locate exact file data start
      const lhNameLen = dv.getUint16(localOffset + 26, true);
      const lhExtraLen = dv.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lhNameLen + lhExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compSize);

      entries[name] = { method, slice };
    }

    async function readTextEntry(path) {
      const clean = path.replace(/^\/+/, '');
      const entry = entries[clean];
      if (!entry) return '';
      let raw;
      if (entry.method === 0) raw = entry.slice;
      else if (entry.method === 8) raw = await inflateRaw(entry.slice);
      else throw new Error('Unsupported ZIP compression method ' + entry.method);
      return decoder.decode(raw);
    }

    return { entries, readTextEntry };
  }

  function colLettersToIndex(letters) {
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  function excelSerialToDateString(serial) {
    // Excel epoch: Dec 30, 1899 (accounts for Lotus 1-2-3 1900 leap-year bug)
    const utcDays = Math.floor(serial) - 25569;
    const ms = utcDays * 86400 * 1000;
    const d = new Date(ms);
    if (isNaN(d.getTime())) return String(serial);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d.getUTCDate()}-${months[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
  }

  function parseStylesXml(stylesXml) {
    // Returns array of cellXfs format types: 'percent' | 'percent0' | 'date' | 'time' | 'normal'
    if (!stylesXml) return [];
    const doc = new DOMParser().parseFromString(stylesXml, 'application/xml');
    const customFmts = {};
    doc.querySelectorAll('numFmt').forEach((el) => {
      const id = Number(el.getAttribute('numFmtId'));
      const code = el.getAttribute('formatCode') || '';
      if (!isNaN(id)) customFmts[id] = code;
    });

    function classifyNumFmt(id) {
      if (id === 9) return 'percent0';
      if (id === 10) return 'percent';
      if (id >= 14 && id <= 17) return 'date';
      if (id >= 18 && id <= 21) return 'time';
      if (id === 22) return 'date';
      const code = (customFmts[id] || '').replace(/"[^"]*"/g, '');
      if (!code) return 'normal';
      if (code.includes('%')) return code.includes('.') ? 'percent' : 'percent0';
      if (/[hHsS]:[mM]/.test(code) && !/[yYdD]/.test(code)) return 'time';
      if (/[yYdD]/.test(code) && /[mMyY]/.test(code)) return 'date';
      return 'normal';
    }

    const xfsNode = doc.querySelector('cellXfs');
    if (!xfsNode) return [];
    return Array.from(xfsNode.children)
      .filter((n) => n.localName === 'xf')
      .map((xf) => classifyNumFmt(Number(xf.getAttribute('numFmtId') || 0)));
  }

  function formatNumberByStyle(numVal, styleKind) {
    if (!isFinite(numVal)) return '';
    if (styleKind === 'percent') return (numVal * 100).toFixed(2).replace(/\.00$/, '.0') + '%';
    if (styleKind === 'percent0') return Math.round(numVal * 100) + '%';
    if (styleKind === 'date' && numVal > 20000 && numVal < 80000) {
      return excelSerialToDateString(numVal);
    }
    if (styleKind === 'time' && numVal >= 0 && numVal < 1) {
      const totalMins = Math.round(numVal * 24 * 60);
      const hh = String(Math.floor(totalMins / 60) % 24).padStart(2, '0');
      const mm = String(totalMins % 60).padStart(2, '0');
      return `${hh}:${mm}`;
    }
    // Clean floating point artifacts like 3.4000000000000004
    const rounded = Math.round(numVal * 1e6) / 1e6;
    return String(rounded);
  }

  function parseSharedStrings(ssXml) {
    if (!ssXml) return [];
    const doc = new DOMParser().parseFromString(ssXml, 'application/xml');
    const out = [];
    const sis = doc.getElementsByTagName('si');
    for (let i = 0; i < sis.length; i++) {
      const ts = sis[i].getElementsByTagName('t');
      let txt = '';
      for (let j = 0; j < ts.length; j++) txt += ts[j].textContent || '';
      out.push(txt);
    }
    return out;
  }

  function parseSheetXml(sheetXml, sharedStrings, cellStyles) {
    const doc = new DOMParser().parseFromString(sheetXml, 'application/xml');
    const rowNodes = doc.getElementsByTagName('row');
    const matrix = [];
    let maxCol = 0;

    for (let r = 0; r < rowNodes.length; r++) {
      const cells = rowNodes[r].getElementsByTagName('c');
      const rowArr = [];
      let hasAnyValue = false;

      for (let c = 0; c < cells.length; c++) {
        const cell = cells[c];
        const ref = cell.getAttribute('r') || '';
        const colMatch = ref.match(/^([A-Z]+)/i);
        const colIdx = colMatch ? colLettersToIndex(colMatch[1].toUpperCase()) : rowArr.length;
        const t = cell.getAttribute('t') || '';
        const sIdx = Number(cell.getAttribute('s') || -1);
        const styleKind = sIdx >= 0 && cellStyles[sIdx] ? cellStyles[sIdx] : 'normal';

        let val = '';
        if (t === 's') {
          const vNode = cell.getElementsByTagName('v')[0];
          const ssIdx = vNode ? Number(vNode.textContent) : -1;
          val = ssIdx >= 0 && sharedStrings[ssIdx] !== undefined ? sharedStrings[ssIdx] : '';
        } else if (t === 'inlineStr') {
          const ts = cell.getElementsByTagName('t');
          for (let k = 0; k < ts.length; k++) val += ts[k].textContent || '';
        } else if (t === 'str' || t === 'e') {
          const vNode = cell.getElementsByTagName('v')[0];
          val = vNode ? vNode.textContent || '' : '';
        } else if (t === 'b') {
          const vNode = cell.getElementsByTagName('v')[0];
          val = vNode && vNode.textContent === '1' ? 'TRUE' : 'FALSE';
        } else {
          const vNode = cell.getElementsByTagName('v')[0];
          if (vNode && vNode.textContent !== '') {
            const num = Number(vNode.textContent);
            val = isNaN(num) ? vNode.textContent : formatNumberByStyle(num, styleKind);
          }
        }

        val = String(val).trim();
        if (val !== '') hasAnyValue = true;
        rowArr[colIdx] = val;
        if (colIdx + 1 > maxCol) maxCol = colIdx + 1;
      }

      if (hasAnyValue) {
        matrix.push(rowArr);
      }
    }

    if (!matrix.length) return [];

    // Trim completely empty leading columns (common when Excel tables start at Column B!)
    let minCol = maxCol;
    matrix.forEach((row) => {
      for (let c = 0; c < row.length; c++) {
        if (row[c] && c < minCol) {
          minCol = c;
          break;
        }
      }
    });
    if (minCol === maxCol) minCol = 0;

    return matrix.map((row) => {
      const clean = [];
      for (let c = minCol; c < maxCol; c++) {
        clean.push(row[c] || '');
      }
      return clean;
    });
  }

  /* --------------------------------------------------------------------------
     PUBLIC API: Parse an uploaded .xlsx File / ArrayBuffer -> Array of Sheets
     -------------------------------------------------------------------------- */
  App.parseXlsxArrayBuffer = async function (arrayBuffer) {
    const zip = await unzipXlsxEntries(arrayBuffer);
    const wbXml = await zip.readTextEntry('xl/workbook.xml');
    const relsXml = await zip.readTextEntry('xl/_rels/workbook.xml.rels');
    const ssXml = await zip.readTextEntry('xl/sharedStrings.xml');
    const stylesXml = await zip.readTextEntry('xl/styles.xml');

    const sharedStrings = parseSharedStrings(ssXml);
    const cellStyles = parseStylesXml(stylesXml);

    // Map relationship rId -> target path
    const relMap = {};
    if (relsXml) {
      const relDoc = new DOMParser().parseFromString(relsXml, 'application/xml');
      const rels = relDoc.getElementsByTagName('Relationship');
      for (let i = 0; i < rels.length; i++) {
        const id = rels[i].getAttribute('Id');
        const target = rels[i].getAttribute('Target') || '';
        if (id && target) {
          relMap[id] = target.startsWith('/') ? target.slice(1) : target.startsWith('xl/') ? target : 'xl/' + target;
        }
      }
    }

    const sheetsMeta = [];
    if (wbXml) {
      const wbDoc = new DOMParser().parseFromString(wbXml, 'application/xml');
      const sheetEls = wbDoc.getElementsByTagName('sheet');
      for (let i = 0; i < sheetEls.length; i++) {
        const el = sheetEls[i];
        const name = el.getAttribute('name') || `Sheet ${i + 1}`;
        const rId =
          el.getAttribute('r:id') ||
          el.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
          '';
        const target = relMap[rId] || `xl/worksheets/sheet${i + 1}.xml`;
        sheetsMeta.push({ name, target });
      }
    }

    if (!sheetsMeta.length) {
      // Fallback: find any xl/worksheets/sheet*.xml
      Object.keys(zip.entries)
        .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
        .sort()
        .forEach((k, idx) => sheetsMeta.push({ name: `Sheet ${idx + 1}`, target: k }));
    }

    const sheets = [];
    for (const meta of sheetsMeta) {
      const sXml = await zip.readTextEntry(meta.target);
      if (!sXml) continue;
      const matrix = parseSheetXml(sXml, sharedStrings, cellStyles);
      if (matrix.length) {
        // Convert matrix to TSV so our smart parser handles headers, units, times, dates & group rows consistently!
        const tsv = matrix.map((row) => row.join('\t')).join('\n');
        sheets.push({
          name: meta.name,
          rowCount: matrix.length,
          colCount: matrix[0].length,
          tsv,
          parsed: App.parseRawDataToDataset(tsv)
        });
      }
    }

    return sheets;
  };

  /* --------------------------------------------------------------------------
     PUBLIC API: Extract plain text paragraphs from an uploaded Word (.docx)
     -------------------------------------------------------------------------- */
  App.extractDocxText = async function (arrayBuffer) {
    const zip = await unzipXlsxEntries(arrayBuffer);
    const docXml = await zip.readTextEntry('word/document.xml');
    if (!docXml) throw new Error('Could not find word/document.xml inside .docx file.');
    const doc = new DOMParser().parseFromString(docXml, 'application/xml');
    const paras = doc.getElementsByTagNameNS('*', 'p');
    const lines = [];
    for (let i = 0; i < paras.length; i++) {
      const ts = paras[i].getElementsByTagNameNS('*', 't');
      let line = '';
      for (let j = 0; j < ts.length; j++) line += ts[j].textContent || '';
      line = line.trim();
      if (line) lines.push(line);
    }
    return lines.join('\n\n');
  };
})(window.EquityApp);
