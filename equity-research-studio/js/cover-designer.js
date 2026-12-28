/* ============================================================================
   EQUITYCRAFT STUDIO — Specialized Workspace: Cover Designer
   - Command & search bar: describe the cover image you want and find real
     editorial photos (free Wikimedia Commons + Wikipedia PageImages, zero key)
     OR generate institutional Studio Artwork offline OR use optional AI Image API
   - Supports BOTH official publication templates:
       1. Equity Research Report (Full-bleed photo, dark gradient, top-right
          Jayabaya crest/logo, italic kicker, bold title, group subtitle)
       2. Technical Projections (Dark obsidian / dimmed visual, italic date,
          bold title, crimson educational disclaimer)
   - 1-Click Apply to Report/Technicals Cover + High-Res 1275x1650 PNG Download!
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  let coverTemplate = 'report'; // 'report' | 'technicals'
  let promptDraft = 'Federal Reserve chairman speaking at podium';
  let searchLoading = false;
  let searchError = '';
  let searchResults = []; // [{ title, thumbUrl, fullUrl, source }]

  const QUICK_PROMPTS = [
    { label: 'Federal Reserve', q: 'Federal Reserve chairman Jerome Powell podium' },
    { label: 'Wall Street / NYSE', q: 'New York Stock Exchange Wall Street trading floor' },
    { label: 'US Treasury / Bonds', q: 'United States Department of the Treasury building' },
    { label: 'Gold Bullion', q: 'Gold bullion bars vault reserve' },
    { label: 'AI & Semiconductors', q: 'Semiconductor silicon wafer microchip' },
    { label: 'Oil & Geopolitics', q: 'Crude oil refinery tanker energy' },
    { label: 'Bitcoin / Markets', q: 'Bitcoin cryptocurrency trading chart' }
  ];

  function getActiveCoverObj(issue) {
    if (coverTemplate === 'technicals') {
      if (!issue.technicalsCover) {
        issue.technicalsCover = {
          kicker: issue.period || 'September 2026',
          title: 'Technical Projections',
          disclaimer: 'Created for educational purposes and Not Financial Advice',
          bgColor: '#171717',
          bgImage: '',
          overlayOpacity: 0.72,
          bgPosition: 'center',
          showLogo: false
        };
      }
      return issue.technicalsCover;
    }
    if (!issue.reportCover) {
      issue.reportCover = {
        kicker: 'Equity Research',
        title: issue.title || 'Rate Hike Surprise',
        subtitle: (App.state && App.state.settings && App.state.settings.researchGroup) || 'Jayabaya Research Group',
        bgImage: '',
        overlayOpacity: 0.62,
        bgPosition: 'top',
        showLogo: true
      };
    }
    return issue.reportCover;
  }

  /* --------------------------------------------------------------------------
     1. FREE LIVE EDITORIAL PHOTO SEARCH (Wikipedia PageImages + Wikimedia Commons)
     -------------------------------------------------------------------------- */
  function cleanCommandToQuery(rawCmd) {
    return String(rawCmd || '')
      .replace(
        /\b(find|search|get|show|create|generate|make|give|me|please|an?|the|cover|image|photo|picture|background|that|fits?|for|about|of|with|my|report|technicals|template)\b/gi,
        ' '
      )
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function searchEditorialPhotos(rawPrompt) {
    const cleaned = cleanCommandToQuery(rawPrompt) || String(rawPrompt || '').trim();
    if (!cleaned) return [];

    const results = [];
    const seen = new Set();

    function pushItem(title, thumbUrl, fullUrl, source) {
      if (!thumbUrl || seen.has(thumbUrl)) return;
      if (/\.(svg|pdf|ogg|ogv|webm|djvu|tif|tiff)$/i.test(fullUrl || thumbUrl)) return;
      seen.add(thumbUrl);
      results.push({ title: title || 'Editorial Photo', thumbUrl, fullUrl: fullUrl || thumbUrl, source });
    }

    // Source A: Wikipedia article lead images (great for Fed chairs, institutions, buildings, markets!)
    const wikiUrl =
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(cleaned)}` +
      `&gsrlimit=12&prop=pageimages&piprop=thumbnail|original&pithumbsize=1000&format=json&origin=*`;

    // Source B: Wikimedia Commons photography search
    const commonsUrl =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        cleaned + ' filetype:bitmap'
      )}&gsrlimit=14&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1000&format=json&origin=*`;

    const [wikiRes, comRes] = await Promise.allSettled([
      fetch(wikiUrl).then((r) => (r.ok ? r.json() : null)),
      fetch(commonsUrl).then((r) => (r.ok ? r.json() : null))
    ]);

    if (wikiRes.status === 'fulfilled' && wikiRes.value && wikiRes.value.query && wikiRes.value.query.pages) {
      const pages = Object.values(wikiRes.value.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99));
      pages.forEach((p) => {
        if (p.thumbnail && p.thumbnail.source) {
          pushItem(p.title, p.thumbnail.source, (p.original && p.original.source) || p.thumbnail.source, 'Wikipedia');
        }
      });
    }

    if (comRes.status === 'fulfilled' && comRes.value && comRes.value.query && comRes.value.query.pages) {
      const pages = Object.values(comRes.value.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99));
      pages.forEach((p) => {
        const info = p.imageinfo && p.imageinfo[0];
        if (!info || !/^image\/(jpeg|png|webp)$/i.test(info.mime || '')) return;
        const w = Number(info.width) || 0;
        const h = Number(info.height) || 0;
        if (w < 320 || h < 240) return;
        const label = String(p.title || '')
          .replace(/^File:/i, '')
          .replace(/\.[^.]+$/, '')
          .replace(/_/g, ' ');
        pushItem(label, info.thumburl || info.url, info.url || info.thumburl, 'Wikimedia');
      });
    }

    return results.slice(0, 14);
  }

  /* --------------------------------------------------------------------------
     2. BUILT-IN OFFLINE EDITORIAL COVER ARTWORK GENERATOR (HTML5 Canvas)
     Creates sleek, institutional macro/technical cover artwork matching prompt!
     -------------------------------------------------------------------------- */
  App.generateStudioCoverArt = function (promptText, tmpl) {
    const W = 1200;
    const H = 1550;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const low = String(promptText || '').toLowerCase();

    // Pick institutional palette based on prompt keywords
    let cTop = '#162849', cMid = '#0e1b33', cBot = '#070b14', accent = '#d4a64a', accent2 = '#3b82f6';
    let motif = 'macro';
    if (/(gold|xau|bullion|commodity|metal|precious)/i.test(low)) {
      cTop = '#36270e'; cMid = '#1c1409'; cBot = '#0a0805'; accent = '#eab308'; accent2 = '#f59e0b'; motif = 'gold';
    } else if (/(bear|crash|hike|inflation|crisis|war|tariff|recession|oil|crude)/i.test(low)) {
      cTop = '#38131a'; cMid = '#1b0d14'; cBot = '#09070b'; accent = '#ef4444'; accent2 = '#f59e0b'; motif = 'volatility';
    } else if (/(ai|chip|tech|nvidia|semiconductor|data|cyber|software)/i.test(low)) {
      cTop = '#0e243d'; cMid = '#0a1628'; cBot = '#050912'; accent = '#38bdf8'; accent2 = '#818cf8'; motif = 'tech';
    } else if (/(btc|bitcoin|crypto|technical|candle|chart|spx|dxy|tlt)/i.test(low) || tmpl === 'technicals') {
      cTop = '#1a1e26'; cMid = '#12151b'; cBot = '#0a0c10'; accent = '#22c55e'; accent2 = '#ec4899'; motif = 'candles';
    }

    // Rich background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
    bgGrad.addColorStop(0, cTop);
    bgGrad.addColorStop(0.55, cMid);
    bgGrad.addColorStop(1, cBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial spotlight
    const rad = ctx.createRadialGradient(W * 0.72, H * 0.28, 40, W * 0.72, H * 0.28, W * 0.75);
    rad.addColorStop(0, accent + '38');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);

    // Architectural financial gridlines
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 80; x < W; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 80; y < H; y += 80) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Seeded pseudo-random from prompt so each command generates a unique cover!
    let seed = 42;
    for (let i = 0; i < low.length; i++) seed = (seed * 31 + low.charCodeAt(i)) % 2147483647;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    if (motif === 'candles') {
      // Dark TradingView-inspired candlestick projection visual
      let price = H * 0.56;
      const count = 34;
      const step = (W - 140) / count;
      for (let i = 0; i < count; i++) {
        const x = 70 + i * step;
        const delta = (rand() - 0.47) * 95;
        const open = price;
        const close = Math.max(220, Math.min(H * 0.78, open - delta));
        const high = Math.min(open, close) - rand() * 55;
        const lowY = Math.max(open, close) + rand() * 55;
        const bull = close < open;
        ctx.strokeStyle = bull ? '#22c55e88' : '#ef444488';
        ctx.fillStyle = bull ? '#22c55eaa' : '#ef4444aa';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x, high); ctx.lineTo(x, lowY); ctx.stroke();
        ctx.fillRect(x - step * 0.3, Math.min(open, close), step * 0.6, Math.max(6, Math.abs(close - open)));
        price = close;
      }
      // Base Case (yellow) & Alternative Case (magenta) projection rays
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(W * 0.68, price); ctx.lineTo(W * 0.92, price - 260); ctx.stroke();
      ctx.strokeStyle = '#ec4899';
      ctx.beginPath(); ctx.moveTo(W * 0.68, price + 12); ctx.lineTo(W * 0.92, price + 220); ctx.stroke();
    } else if (motif === 'tech') {
      // Glowing semiconductor circuit paths
      for (let i = 0; i < 24; i++) {
        const y = 160 + i * 44;
        ctx.strokeStyle = i % 2 === 0 ? accent + '55' : accent2 + '44';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        const turnX = 240 + rand() * 680;
        ctx.lineTo(turnX, y);
        ctx.lineTo(turnX + 60, y - 55);
        ctx.lineTo(W, y - 55);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(turnX, y, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Institutional macro yield-curve & multi-layer wave motif (Fed / Gold / Equities / Crisis)
      for (let layer = 0; layer < 4; layer++) {
        ctx.beginPath();
        let y = H * (0.42 + layer * 0.08);
        ctx.moveTo(0, y);
        const pts = [];
        for (let x = 0; x <= W; x += 60) {
          y += (rand() - 0.52) * 58;
          y = Math.max(180, Math.min(H * 0.8, y));
          pts.push({ x, y });
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = layer === 0 ? accent : layer === 1 ? accent2 : 'rgba(255,255,255,0.22)';
        ctx.lineWidth = layer === 0 ? 5 : 2.5;
        ctx.stroke();

        // Fill subtle area beneath main curve
        if (layer === 0) {
          ctx.lineTo(W, H);
          ctx.lineTo(0, H);
          ctx.closePath();
          const areaG = ctx.createLinearGradient(0, 200, 0, H);
          areaG.addColorStop(0, accent + '36');
          areaG.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = areaG;
          ctx.fill();
        }
      }

      // Geometric architectural accent pillars (Fed / Treasury / Gold bar aesthetic)
      for (let b = 0; b < 7; b++) {
        const bx = 90 + b * 155;
        const bh = 240 + rand() * 440;
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(bx, H - bh - 120, 72, bh);
        ctx.strokeStyle = accent + '30';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, H - bh - 120, 72, bh);
      }
    }

    return canvas.toDataURL('image/jpeg', 0.9);
  };

  /* --------------------------------------------------------------------------
     3. OPTIONAL AI IMAGE GENERATION (BYOK OpenAI / Gemini Imagen)
     -------------------------------------------------------------------------- */
  async function generateAiCoverImage(promptText) {
    const ai = (App.state && App.state.settings && App.state.settings.ai) || {};
    const apiKey = String(ai.apiKey || '').trim();
    if (!apiKey) throw new Error('NO_KEY');

    const fullPrompt = `Institutional editorial financial magazine cover photograph, dramatic lighting, clean dark lower third for typography, no text or watermarks: ${promptText}`;

    if (ai.provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
        body: JSON.stringify({ model: 'dall-e-3', prompt: fullPrompt, n: 1, size: '1024x1792', response_format: 'b64_json' })
      });
      if (!res.ok) throw new Error('OpenAI Image API ' + res.status + ': ' + (await res.text()).slice(0, 180));
      const json = await res.json();
      const b64 = json.data && json.data[0] && json.data[0].b64_json;
      if (!b64) throw new Error('No image returned from OpenAI.');
      return 'data:image/png;base64,' + b64;
    }

    // Google Gemini Imagen 3
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict';
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        instances: [{ prompt: fullPrompt }],
        parameters: { sampleCount: 1, aspectRatio: '3:4' }
      })
    });
    if (!res.ok) throw new Error('Gemini Imagen API ' + res.status + ': ' + (await res.text()).slice(0, 180));
    const json = await res.json();
    const b64 = json.predictions && json.predictions[0] && json.predictions[0].bytesBase64Encoded;
    if (!b64) throw new Error('No image returned from Imagen.');
    return 'data:image/png;base64,' + b64;
  }

  /* --------------------------------------------------------------------------
     4. COMPOSITE FULL HIGH-RES COVER PNG EXPORTER (1275 x 1650 Letter)
     -------------------------------------------------------------------------- */
  function loadCorsImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!/^data:/i.test(src)) img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not load image for PNG composite'));
      img.src = src;
    });
  }

  function wrapCanvasText(ctx, text, x, startY, maxWidth, lineHeight) {
    const words = String(text || '').split(/\s+/);
    let line = '';
    let y = startY;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y);
        line = words[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
    }
    return y;
  }

  async function downloadCompositeCoverPng(issue) {
    const W = 1275;
    const H = 1650;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const cov = getActiveCoverObj(issue);
    const settings = (App.state && App.state.settings) || {};

    // Base fill
    if (coverTemplate === 'technicals') {
      ctx.fillStyle = cov.bgColor || '#171717';
      ctx.fillRect(0, 0, W, H);
    } else {
      const g = ctx.createRadialGradient(W * 0.75, H * 0.22, 60, W * 0.5, H * 0.5, H);
      g.addColorStop(0, '#294578');
      g.addColorStop(0.55, '#14223d');
      g.addColorStop(1, '#090e1a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // Background image (cover fit with focal alignment)
    if (cov.bgImage) {
      try {
        const img = await loadCorsImage(cov.bgImage);
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        const dx = (W - dw) / 2;
        const dy = cov.bgPosition === 'top' ? 0 : cov.bgPosition === 'bottom' ? H - dh : (H - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
      } catch (err) {
        App.toast('External photo blocked canvas export — using clean gradient cover.', 'warn');
      }
    }

    // Gradient / Darken Overlay
    const op = cov.overlayOpacity !== undefined ? Number(cov.overlayOpacity) : coverTemplate === 'technicals' ? 0.76 : 0.62;
    if (coverTemplate === 'technicals') {
      ctx.fillStyle = `rgba(18, 18, 18, ${cov.bgImage ? op : 0})`;
      ctx.fillRect(0, 0, W, H);
    } else {
      const ov = ctx.createLinearGradient(0, 0, 0, H);
      ov.addColorStop(0, `rgba(10,16,30,${Math.max(0.05, op * 0.28)})`);
      ov.addColorStop(0.54, `rgba(8,13,24,${op})`);
      ov.addColorStop(1, `rgba(0,0,0,${Math.min(0.98, op + 0.34)})`);
      ctx.fillStyle = ov;
      ctx.fillRect(0, 0, W, H);
    }

    // Top-right Logo / Crest (Report default ON, Technicals optional)
    const showLogo = cov.showLogo !== undefined ? cov.showLogo : coverTemplate === 'report';
    if (showLogo) {
      const lx = W - 185;
      const ly = 72;
      const ls = 118;
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.fillRect(lx, ly, ls, ls);
      if (settings.logoDataUrl) {
        try {
          const logoImg = await loadCorsImage(settings.logoDataUrl);
          ctx.drawImage(logoImg, lx + 6, ly + 6, ls - 12, ls - 12);
        } catch {}
      } else {
        ctx.fillStyle = '#1f335c';
        ctx.font = 'bold 44px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(settings.crestText || 'JR', lx + ls / 2, ly + ls / 2);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      }
    }

    // Typography matching both Jayabaya PDFs
    const padX = 96;
    const maxW = W - padX * 2;
    if (coverTemplate === 'technicals') {
      let y = H * 0.44;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'italic bold 48px "Segoe UI", Arial, sans-serif';
      y = wrapCanvasText(ctx, cov.kicker || issue.period || 'September 2026', padX, y, maxW, 58);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 78px "Segoe UI", Arial, sans-serif';
      y = wrapCanvasText(ctx, cov.title || 'Technical Projections', padX, y + 26, maxW, 92);

      ctx.fillStyle = '#991b22';
      ctx.font = 'bold 48px "Segoe UI", Arial, sans-serif';
      wrapCanvasText(
        ctx,
        cov.disclaimer || 'Created for educational purposes and Not Financial Advice',
        padX,
        y + 18,
        maxW * 0.85,
        62
      );
    } else {
      let y = H - 360;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'italic bold 46px "Segoe UI", Arial, sans-serif';
      y = wrapCanvasText(ctx, cov.kicker || 'Equity Research', padX, y, maxW, 56);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 78px "Segoe UI", Arial, sans-serif';
      y = wrapCanvasText(ctx, cov.title || issue.title || 'Rate Hike Surprise', padX, y + 22, maxW, 90);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
      wrapCanvasText(ctx, cov.subtitle || settings.researchGroup || 'Jayabaya Research Group', padX, y + 18, maxW, 52);
    }

    const a = document.createElement('a');
    const slug = (cov.title || issue.title || 'Cover').replace(/[^a-z0-9_-]+/gi, '_');
    a.href = canvas.toDataURL('image/png');
    a.download = `${slug}_${coverTemplate === 'technicals' ? 'Technicals' : 'Report'}_Cover.png`;
    a.click();
    App.toast('Downloaded high-resolution Cover PNG!');
  }

  /* --------------------------------------------------------------------------
     5. MAIN RENDERER: COVER DESIGNER WORKSPACE
     -------------------------------------------------------------------------- */
  App.renderCoverDesigner = function (container) {
    const issue = App.getActiveIssue();
    if (!issue) return;
    const cov = getActiveCoverObj(issue);
    const op = cov.overlayOpacity !== undefined ? Number(cov.overlayOpacity) : coverTemplate === 'technicals' ? 0.72 : 0.62;
    const pos = cov.bgPosition || (coverTemplate === 'report' ? 'top' : 'center');
    const showLogo = cov.showLogo !== undefined ? cov.showLogo : coverTemplate === 'report';

    container.innerHTML = `
      <div class="studio-3pane" style="grid-template-columns:340px minmax(0,1fr) 310px">
        <!-- LEFT PANEL: Command Prompt & Image Finder / Generator -->
        <aside class="studio-list-pane">
          <div class="pane-header">
            <h3>Find or Generate Cover Image</h3>
          </div>
          <div class="pane-scroll" style="display:flex;flex-direction:column;gap:12px">
            <!-- Template Selector -->
            <div>
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--ink-muted);margin-bottom:6px">1. Choose Cover Template</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                <button type="button" class="btn-ghost-sm ${coverTemplate === 'report' ? 'active-toggle' : ''}" id="btnCovTmplReport" style="padding:8px">📄 Equity Report</button>
                <button type="button" class="btn-ghost-sm ${coverTemplate === 'technicals' ? 'active-toggle' : ''}" id="btnCovTmplTech" style="padding:8px">📈 Technicals</button>
              </div>
            </div>

            <!-- Natural-Language Command Box -->
            <div>
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--ink-muted);margin-bottom:5px">2. Command / Describe Cover Image</div>
              <textarea id="txtCoverCommand" class="textarea-sm full-width" rows="3" placeholder="e.g. Find an image of the Federal Reserve chairman speaking, Wall Street bull, gold bars, oil crisis, AI chips...">${App.escapeHtml(
                promptDraft
              )}</textarea>
              <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
                <button type="button" class="btn-primary full-width" id="btnCovFindPhotos" ${searchLoading ? 'disabled' : ''}>${
                  searchLoading ? 'Searching Real Photos...' : '🔍 Find Real Photos Matching Command'
                }</button>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
                  <button type="button" class="btn-gold-sm" id="btnCovGenStudio">🎨 Studio Artwork</button>
                  <button type="button" class="btn-ghost-sm" id="btnCovGenAi" title="Uses optional OpenAI or Gemini API key from Settings">✨ AI Image</button>
                </div>
              </div>
            </div>

            <!-- Quick Editorial Topic Chips -->
            <div>
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--ink-muted);margin-bottom:6px">Quick Topics</div>
              <div style="display:flex;flex-wrap:wrap;gap:5px">
                ${QUICK_PROMPTS.map(
                  (qp, idx) => `<button type="button" class="btn-ghost-sm" data-cov-quick="${idx}" style="font-size:11px;padding:3px 8px">${App.escapeHtml(qp.label)}</button>`
                ).join('')}
              </div>
            </div>

            <!-- Upload / Paste Custom Photo -->
            <div style="display:flex;gap:6px;border-top:1px solid var(--border);padding-top:10px">
              <button type="button" class="btn-ghost-sm" style="flex:1" id="btnCovUploadFile">↑ Upload Photo</button>
              <input type="file" id="inpCovUploadFile" accept="image/*" style="display:none" />
              ${cov.bgImage ? `<button type="button" class="btn-danger-sm" id="btnCovClearBg">Clear</button>` : ''}
            </div>
            <div class="muted" style="font-size:11px;margin-top:-6px">Tip: You can also press <strong>Ctrl+V</strong> anywhere here to paste a screenshot or image!</div>

            <!-- Live Search Results Photo Gallery -->
            <div style="border-top:1px solid var(--border);padding-top:10px">
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--ink-muted);margin-bottom:8px">
                Matched Photos ${searchResults.length ? `(${searchResults.length} — click any to apply)` : ''}
              </div>
              ${
                searchError
                  ? `<div style="padding:8px;border-radius:6px;background:var(--status-warn-bg);color:var(--status-warn);font-size:12px">${App.escapeHtml(searchError)}</div>`
                  : searchResults.length
                  ? `<div class="cover-results-grid">
                      ${searchResults
                        .map(
                          (item, idx) => `
                          <button type="button" class="cover-result-tile" data-pick-cover="${idx}" title="${App.escapeHtml(item.title)} (${item.source})">
                            <img src="${App.escapeHtml(item.thumbUrl)}" alt="${App.escapeHtml(item.title)}" loading="lazy" />
                            <span>${App.escapeHtml(item.title.slice(0, 34))}</span>
                          </button>
                        `
                        )
                        .join('')}
                    </div>`
                  : `<div class="muted" style="font-size:12px">Type a description above and click <strong>🔍 Find Real Photos</strong> (searches Wikipedia &amp; Wikimedia Commons for real editorial photography) or click <strong>🎨 Studio Artwork</strong> for instant offline cover graphics.</div>`
              }
            </div>
          </div>
        </aside>

        <!-- CENTER STAGE: Live Publication Cover Preview -->
        <section class="gdocs-pane">
          <div class="gdocs-header" style="padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:8px">
              <span style="font-size:18px">🎨</span>
              <strong style="font-size:14.5px">${
                coverTemplate === 'technicals' ? 'Technical Projections Cover Preview' : 'Equity Research Report Cover Preview'
              }</strong>
              <span class="badge-pill" style="background:var(--accent-navy-soft);color:var(--accent-navy)">Live Synced</span>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn-primary-sm" id="btnCovDownloadPng">↓ Download Cover PNG</button>
              <button type="button" class="btn-gold-sm" id="btnCovOpenTarget">${
                coverTemplate === 'technicals' ? 'Open Technicals Preview →' : 'Open Report Preview →'
              }</button>
            </div>
          </div>

          <div class="gdocs-desk" style="padding:22px 24px 40px">
            <div id="liveCoverStageWrap" style="width:100%;max-width:520px">
              ${
                coverTemplate === 'technicals'
                  ? App.renderTechnicalsCoverHtml(issue, false)
                  : App.renderReportCoverHtml(issue, false)
              }
            </div>
          </div>
        </section>

        <!-- RIGHT PANEL: Cover Typography & Template Styling -->
        <aside class="studio-inspector">
          <div class="pane-header">
            <h3>Template Text &amp; Style</h3>
          </div>
          <div class="inspector-body" style="display:flex;flex-direction:column;gap:12px">
            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">
              ${coverTemplate === 'technicals' ? 'Date / Period (Italic)' : 'Kicker (Italic)'}
              <input type="text" id="inpDesKicker" class="input-sm" value="${App.escapeHtml(
                cov.kicker || (coverTemplate === 'technicals' ? issue.period || 'September 2026' : 'Equity Research')
              )}" />
            </label>

            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">
              Main Cover Title
              <input type="text" id="inpDesTitle" class="input-sm" value="${App.escapeHtml(
                cov.title || (coverTemplate === 'technicals' ? 'Technical Projections' : issue.title || '')
              )}" />
            </label>

            ${
              coverTemplate === 'technicals'
                ? `
              <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">
                Crimson Disclaimer
                <textarea id="inpDesDisclaimer" class="textarea-sm" rows="3">${App.escapeHtml(
                  cov.disclaimer || 'Created for educational purposes and Not Financial Advice'
                )}</textarea>
              </label>
            `
                : `
              <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">
                Research Group Subtitle
                <input type="text" id="inpDesSubtitle" class="input-sm" value="${App.escapeHtml(
                  cov.subtitle || (App.state.settings && App.state.settings.researchGroup) || 'Jayabaya Research Group'
                )}" />
              </label>
            `
            }

            <div style="border-top:1px solid var(--border);padding-top:10px;display:flex;flex-direction:column;gap:10px">
              <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">
                <span>Dark Overlay Strength: <strong id="lblOverlayPct">${Math.round(op * 100)}%</strong></span>
                <input type="range" id="rngDesOverlay" min="0" max="95" value="${Math.round(op * 100)}" />
              </label>

              <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600">
                Photo Framing / Focus
                <select id="selDesPos" class="select-sm">
                  <option value="top" ${pos === 'top' ? 'selected' : ''}>Top (Best for Portraits / Speakers)</option>
                  <option value="center" ${pos === 'center' ? 'selected' : ''}>Center</option>
                  <option value="bottom" ${pos === 'bottom' ? 'selected' : ''}>Bottom</option>
                </select>
              </label>

              <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;cursor:pointer">
                <input type="checkbox" id="chkDesLogo" ${showLogo ? 'checked' : ''} />
                Show Top-Right Group Logo / Crest
              </label>

              <div style="display:flex;gap:6px">
                <button type="button" class="btn-ghost-sm" style="flex:1" id="btnDesUploadLogo">↑ Upload Custom Logo</button>
                <input type="file" id="inpDesUploadLogo" accept="image/*" style="display:none" />
              </div>
            </div>
          </div>
        </aside>
      </div>
    `;

    bindCoverDesignerEvents(container, issue, cov);
  };

  function refreshLiveCoverPreview(issue) {
    const wrap = document.getElementById('liveCoverStageWrap');
    if (!wrap) return;
    wrap.innerHTML =
      coverTemplate === 'technicals'
        ? App.renderTechnicalsCoverHtml(issue, false)
        : App.renderReportCoverHtml(issue, false);
  }

  function bindCoverDesignerEvents(container, issue, cov) {
    const btnR = container.querySelector('#btnCovTmplReport');
    const btnT = container.querySelector('#btnCovTmplTech');
    if (btnR) btnR.addEventListener('click', () => { coverTemplate = 'report'; App.render(); });
    if (btnT) btnT.addEventListener('click', () => { coverTemplate = 'technicals'; App.render(); });

    const cmdEl = container.querySelector('#txtCoverCommand');
    if (cmdEl) cmdEl.addEventListener('input', () => { promptDraft = cmdEl.value; });

    async function runSearch(queryText) {
      promptDraft = queryText;
      searchLoading = true;
      searchError = '';
      App.render();
      try {
        const hits = await searchEditorialPhotos(queryText);
        searchResults = hits;
        if (!hits.length) {
          searchError = 'No photos matched that exact phrase — try shorter keywords (e.g. "Federal Reserve", "Gold bars", "Wall Street") or click Studio Artwork.';
        }
      } catch (err) {
        searchError = 'Photo search needs an internet connection (' + (err.message || err) + '). You can still use Studio Artwork offline!';
      } finally {
        searchLoading = false;
        App.render();
      }
    }

    const btnFind = container.querySelector('#btnCovFindPhotos');
    if (btnFind) {
      btnFind.addEventListener('click', () => {
        const q = (cmdEl && cmdEl.value.trim()) || promptDraft.trim();
        if (!q) return App.toast('Describe the cover image you want first.', 'warn');
        runSearch(q);
      });
    }

    container.querySelectorAll('[data-cov-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qp = QUICK_PROMPTS[Number(btn.getAttribute('data-cov-quick'))];
        if (qp) runSearch(qp.q);
      });
    });

    // Click a photo from the search gallery -> apply directly to cover!
    container.querySelectorAll('[data-pick-cover]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const item = searchResults[Number(btn.getAttribute('data-pick-cover'))];
        if (!item) return;
        cov.bgImage = item.thumbUrl || item.fullUrl;
        App.saveAndRender();
        App.toast(`Applied "${item.title.slice(0, 42)}" to ${coverTemplate === 'technicals' ? 'Technicals' : 'Equity Report'} cover!`);
      });
    });

    // Offline Studio Artwork Generator
    const btnArt = container.querySelector('#btnCovGenStudio');
    if (btnArt) {
      btnArt.addEventListener('click', () => {
        const q = (cmdEl && cmdEl.value.trim()) || cov.title || 'Equity Research';
        cov.bgImage = App.generateStudioCoverArt(q, coverTemplate);
        App.saveAndRender();
        App.toast('Generated institutional cover artwork!');
      });
    }

    // Optional AI Image Generation (BYOK)
    const btnAi = container.querySelector('#btnCovGenAi');
    if (btnAi) {
      btnAi.addEventListener('click', async () => {
        const q = (cmdEl && cmdEl.value.trim()) || cov.title || 'Equity Research';
        if (!App.hasAiKey()) {
          App.toast('Add an optional OpenAI or Gemini API key in Branding & AI Settings for AI image generation — generating Studio Artwork instead!', 'warn');
          cov.bgImage = App.generateStudioCoverArt(q, coverTemplate);
          App.saveAndRender();
          return;
        }
        btnAi.disabled = true;
        btnAi.textContent = 'Generating...';
        try {
          cov.bgImage = await generateAiCoverImage(q);
          App.saveAndRender();
          App.toast('Generated bespoke AI cover image!');
        } catch (err) {
          App.toast('AI image error: ' + err.message, 'error');
        } finally {
          btnAi.disabled = false;
          btnAi.textContent = '✨ AI Image';
        }
      });
    }

    // Upload / Paste custom image
    const btnUp = container.querySelector('#btnCovUploadFile');
    const inpUp = container.querySelector('#inpCovUploadFile');
    const btnClr = container.querySelector('#btnCovClearBg');
    if (btnUp && inpUp) {
      btnUp.addEventListener('click', () => inpUp.click());
      inpUp.addEventListener('change', async () => {
        const f = inpUp.files && inpUp.files[0];
        inpUp.value = '';
        if (!f) return;
        cov.bgImage = await App.readFileAsDataUrl(f);
        App.saveAndRender();
        App.toast('Uploaded custom cover photo!');
      });
    }
    if (btnClr) {
      btnClr.addEventListener('click', () => {
        cov.bgImage = '';
        App.saveAndRender();
      });
    }

    container.addEventListener('paste', async (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) {
            e.preventDefault();
            cov.bgImage = await App.readFileAsDataUrl(f);
            App.saveAndRender();
            App.toast('Pasted cover image from clipboard!');
            return;
          }
        }
      }
    });

    // Right panel typography & style bindings
    const kEl = container.querySelector('#inpDesKicker');
    const tEl = container.querySelector('#inpDesTitle');
    const sEl = container.querySelector('#inpDesSubtitle');
    const dEl = container.querySelector('#inpDesDisclaimer');
    const rEl = container.querySelector('#rngDesOverlay');
    const pEl = container.querySelector('#selDesPos');
    const lChk = container.querySelector('#chkDesLogo');

    if (kEl) kEl.addEventListener('input', () => { cov.kicker = kEl.value; refreshLiveCoverPreview(issue); App.saveState(); });
    if (tEl) tEl.addEventListener('input', () => { cov.title = tEl.value; refreshLiveCoverPreview(issue); App.saveState(); });
    if (sEl) sEl.addEventListener('input', () => { cov.subtitle = sEl.value; refreshLiveCoverPreview(issue); App.saveState(); });
    if (dEl) dEl.addEventListener('input', () => { cov.disclaimer = dEl.value; refreshLiveCoverPreview(issue); App.saveState(); });
    if (rEl) {
      rEl.addEventListener('input', () => {
        cov.overlayOpacity = Number(rEl.value) / 100;
        const lbl = document.getElementById('lblOverlayPct');
        if (lbl) lbl.textContent = rEl.value + '%';
        refreshLiveCoverPreview(issue);
        App.saveState();
      });
    }
    if (pEl) pEl.addEventListener('change', () => { cov.bgPosition = pEl.value; refreshLiveCoverPreview(issue); App.saveState(true); });
    if (lChk) lChk.addEventListener('change', () => { cov.showLogo = lChk.checked; refreshLiveCoverPreview(issue); App.saveState(true); });

    const btnLogo = container.querySelector('#btnDesUploadLogo');
    const inpLogo = container.querySelector('#inpDesUploadLogo');
    if (btnLogo && inpLogo) {
      btnLogo.addEventListener('click', () => inpLogo.click());
      inpLogo.addEventListener('change', async () => {
        const f = inpLogo.files && inpLogo.files[0];
        inpLogo.value = '';
        if (!f) return;
        App.state.settings.logoDataUrl = await App.readFileAsDataUrl(f);
        App.saveAndRender();
        App.toast('Updated group logo!');
      });
    }

    // Download composite cover PNG & jump to publication
    const btnDl = container.querySelector('#btnCovDownloadPng');
    if (btnDl) btnDl.addEventListener('click', () => downloadCompositeCoverPng(issue));

    const btnJump = container.querySelector('#btnCovOpenTarget');
    if (btnJump) {
      btnJump.addEventListener('click', () => {
        App.saveState(true);
        App.switchWorkspace(coverTemplate === 'technicals' ? 'technicals' : 'report');
      });
    }
  }
})(window.EquityApp);
