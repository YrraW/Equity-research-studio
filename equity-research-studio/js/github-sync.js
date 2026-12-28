/* ============================================================================
   EQUITYCRAFT STUDIO — Two-Way GitHub Team Sync (Zero Backend Required!)
   Uses the official GitHub Contents REST API (CORS-enabled natively in browsers)
   to sync Issues, Equity Reports, Technicals, Charts, News Desk & Glossary
   between teammates through a single `team-data.json` file in your GitHub repo.

   SECURITY:
   - Never uploads personal AI API keys or GitHub tokens to GitHub!
   - Token is stored ONLY locally in each teammate's browser localStorage.
   - Smart ID-based merge prevents overwriting a teammate's simultaneous edits!
   ============================================================================ */

window.EquityApp = window.EquityApp || {};

(function (App) {
  const SYNC_STORAGE_KEY = 'EquityCraftGitHubSync_v1';
  let pollTimer = null;
  let autoPushTimer = null;
  let syncBusy = false;

  App.ghSyncStatus = {
    state: 'idle', // 'idle' | 'syncing' | 'synced' | 'error'
    lastSha: '',
    lastSyncedAt: '',
    lastAuthor: '',
    lastError: ''
  };

  App.loadGitHubSyncConfig = function () {
    try {
      const raw = localStorage.getItem(SYNC_STORAGE_KEY);
      if (raw) {
        const cfg = JSON.parse(raw);
        return Object.assign(
          {
            enabled: false,
            owner: '',
            repo: '',
            branch: 'main',
            filePath: 'team-data.json',
            token: '',
            memberName: 'Analyst',
            autoSync: true,
            pollSeconds: 25
          },
          cfg
        );
      }
    } catch {}
    // Auto-detect owner & repo when hosted on GitHub Pages (*.github.io/<repo>/)
    let detectedOwner = '';
    let detectedRepo = '';
    try {
      const hostMatch = String(window.location.hostname || '').match(/^([a-z0-9-]+)\.github\.io$/i);
      if (hostMatch) {
        detectedOwner = hostMatch[1];
        const seg = String(window.location.pathname || '').split('/').filter(Boolean)[0] || '';
        if (seg && !seg.endsWith('.html')) detectedRepo = seg;
      }
    } catch {}
    return {
      enabled: false,
      owner: detectedOwner,
      repo: detectedRepo,
      branch: 'main',
      filePath: 'team-data.json',
      token: '',
      memberName: 'Analyst',
      autoSync: true,
      pollSeconds: 25
    };
  };

  App.saveGitHubSyncConfig = function (cfg) {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(cfg));
    App.updateGitHubSyncPill();
    App.restartGitHubAutoPoll();
  };

  // UTF-8 safe Base64 helpers (handles emojis, em-dashes, smart quotes, etc.)
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  /* --------------------------------------------------------------------------
     BUILD SANITIZED PAYLOAD (NEVER INCLUDES SECRETS / TOKENS / AI KEYS!)
     -------------------------------------------------------------------------- */
  App.buildTeamSyncPayload = function (state, memberName) {
    const s = state || App.state;
    const brand = (s && s.settings) || {};
    return {
      schemaVersion: 1,
      syncedAt: new Date().toISOString(),
      syncedBy: (memberName || 'Analyst').trim(),
      activeIssueId: s.activeIssueId,
      branding: {
        researchGroup: brand.researchGroup || 'Jayabaya Research Group',
        brandTitle: brand.brandTitle || 'EquityCraft',
        crestText: brand.crestText || 'JR',
        logoDataUrl: brand.logoDataUrl || '',
        disclaimer: brand.disclaimer || 'Created for educational purposes and Not Financial Advice'
      },
      issues: JSON.parse(JSON.stringify(s.issues || [])),
      glossary: JSON.parse(JSON.stringify(s.glossary || [])),
      deletedIds: Array.isArray(s.deletedIds) ? s.deletedIds.slice(-300) : []
    };
  };

  /* --------------------------------------------------------------------------
     SMART TWO-WAY MERGE BY ID (Combines simultaneous edits from both teammates!)
     -------------------------------------------------------------------------- */
  function mergeArrayById(localArr, remoteArr, deletedSet, preferRemote) {
    const lMap = new Map();
    const rMap = new Map();
    (localArr || []).forEach((it) => it && it.id && lMap.set(it.id, it));
    (remoteArr || []).forEach((it) => it && it.id && rMap.set(it.id, it));

    const order = [];
    const seen = new Set();
    const addKey = (id) => {
      if (!seen.has(id) && !deletedSet.has(id)) {
        seen.add(id);
        order.push(id);
      }
    };
    (preferRemote ? remoteArr || [] : localArr || []).forEach((it) => it && it.id && addKey(it.id));
    (preferRemote ? localArr || [] : remoteArr || []).forEach((it) => it && it.id && addKey(it.id));

    return order.map((id) => {
      const l = lMap.get(id);
      const r = rMap.get(id);
      if (l && !r) return l;
      if (r && !l) return r;
      const lt = Date.parse(l.updatedAt || l.createdAt || '') || 0;
      const rt = Date.parse(r.updatedAt || r.createdAt || '') || 0;
      if (rt > lt) return r;
      if (lt > rt) return l;
      return preferRemote ? r : l;
    });
  }

  App.mergeTeamPayloadIntoState = function (localState, remotePayload, preferRemote) {
    if (!remotePayload || !Array.isArray(remotePayload.issues)) return localState;
    const deletedSet = new Set([...(localState.deletedIds || []), ...(remotePayload.deletedIds || [])]);

    // Merge issues deeply (newsItems, charts, technicalsAssets, reportSections!)
    const localIssues = localState.issues || [];
    const remoteIssues = remotePayload.issues || [];
    const lIssMap = new Map(localIssues.map((i) => [i.id, i]));
    const rIssMap = new Map(remoteIssues.map((i) => [i.id, i]));

    const issueIds = [];
    const seenIss = new Set();
    const pushIss = (id) => {
      if (id && !seenIss.has(id) && !deletedSet.has(id)) {
        seenIss.add(id);
        issueIds.push(id);
      }
    };
    (preferRemote ? remoteIssues : localIssues).forEach((i) => pushIss(i.id));
    (preferRemote ? localIssues : remoteIssues).forEach((i) => pushIss(i.id));

    const mergedIssues = issueIds.map((id) => {
      const l = lIssMap.get(id);
      const r = rIssMap.get(id);
      if (l && !r) return l;
      if (r && !l) return r;
      const base = preferRemote ? Object.assign({}, l, r) : Object.assign({}, r, l);
      base.reportSections = mergeArrayById(l.reportSections, r.reportSections, deletedSet, preferRemote);
      base.technicalsAssets = mergeArrayById(l.technicalsAssets, r.technicalsAssets, deletedSet, preferRemote);
      base.charts = mergeArrayById(l.charts, r.charts, deletedSet, preferRemote);
      base.newsItems = mergeArrayById(l.newsItems, r.newsItems, deletedSet, preferRemote);
      return base;
    });

    localState.issues = mergedIssues.length ? mergedIssues : localIssues;
    localState.glossary = mergeArrayById(localState.glossary, remotePayload.glossary, deletedSet, preferRemote);
    localState.deletedIds = Array.from(deletedSet).slice(-300);

    if (remotePayload.branding && localState.settings) {
      localState.settings.researchGroup = remotePayload.branding.researchGroup || localState.settings.researchGroup;
      localState.settings.brandTitle = remotePayload.branding.brandTitle || localState.settings.brandTitle;
      localState.settings.crestText = remotePayload.branding.crestText || localState.settings.crestText;
      if (remotePayload.branding.logoDataUrl) localState.settings.logoDataUrl = remotePayload.branding.logoDataUrl;
    }

    if (!localState.issues.some((i) => i.id === localState.activeIssueId) && localState.issues.length) {
      localState.activeIssueId = remotePayload.activeIssueId || localState.issues[0].id;
    }
    return localState;
  };

  /* --------------------------------------------------------------------------
     GITHUB REST API CALLS (Pull & Push)
     -------------------------------------------------------------------------- */
  function buildApiHeaders(token, acceptRaw) {
    const h = {
      Accept: acceptRaw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (token && token.trim()) h.Authorization = 'Bearer ' + token.trim();
    return h;
  }

  async function fetchRemoteFileMeta(cfg) {
    const owner = encodeURIComponent(cfg.owner.trim());
    const repo = encodeURIComponent(cfg.repo.trim());
    const path = cfg.filePath
      .trim()
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const branch = encodeURIComponent((cfg.branch || 'main').trim());
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}&_t=${Date.now()}`;

    const res = await fetch(url, { headers: buildApiHeaders(cfg.token, false), cache: 'no-store' });
    if (res.status === 404) return { exists: false, sha: '', payload: null };
    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(`GitHub API ${res.status}: ${errTxt.slice(0, 180)}`);
    }
    const meta = await res.json();
    let jsonText = '';
    if (meta.content) {
      jsonText = base64ToUtf8(meta.content);
    } else if (meta.sha) {
      // File > 1 MB: read via Git Blob API
      const blobRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/blobs/${encodeURIComponent(meta.sha)}`,
        { headers: buildApiHeaders(cfg.token, false), cache: 'no-store' }
      );
      if (!blobRes.ok) throw new Error(`GitHub Blob API ${blobRes.status}`);
      const blobJson = await blobRes.json();
      jsonText = base64ToUtf8(blobJson.content || '');
    }
    const payload = jsonText ? JSON.parse(jsonText) : null;
    return { exists: true, sha: meta.sha || '', payload };
  }

  App.pullFromGitHub = async function (opts) {
    const silent = Boolean(opts && opts.silent);
    const cfg = App.loadGitHubSyncConfig();
    if (!cfg.owner || !cfg.repo) {
      if (!silent) App.toast('Configure your GitHub Owner & Repo in Team Sync first.', 'warn');
      return false;
    }
    if (syncBusy) return false;
    syncBusy = true;
    App.ghSyncStatus.state = 'syncing';
    App.updateGitHubSyncPill();

    try {
      const remote = await fetchRemoteFileMeta(cfg);
      if (!remote.exists || !remote.payload) {
        App.ghSyncStatus.state = 'synced';
        App.ghSyncStatus.lastError = '';
        App.updateGitHubSyncPill();
        if (!silent) App.toast('No team-data.json on GitHub yet — click "Push Now" to publish your first snapshot.', 'warn');
        return false;
      }

      const changed = remote.sha && remote.sha !== App.ghSyncStatus.lastSha;
      App.ghSyncStatus.lastSha = remote.sha;
      App.ghSyncStatus.lastSyncedAt = remote.payload.syncedAt || new Date().toISOString();
      App.ghSyncStatus.lastAuthor = remote.payload.syncedBy || 'Teammate';
      App.ghSyncStatus.state = 'synced';
      App.ghSyncStatus.lastError = '';

      if (changed || !silent) {
        // Don't interrupt active typing during background poll unless user triggered pull or isn't typing
        const activeEl = document.activeElement;
        const isTyping =
          silent &&
          activeEl &&
          (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable);

        App.mergeTeamPayloadIntoState(App.state, remote.payload, true);
        App.saveState(true, { skipAutoPush: true });
        if (!isTyping) {
          App.render();
        }
        if (changed) {
          App.toast(`Synced latest updates from ${App.ghSyncStatus.lastAuthor}!`);
        } else if (!silent) {
          App.toast('Already up to date with GitHub!');
        }
      }
      App.updateGitHubSyncPill();
      return true;
    } catch (err) {
      App.ghSyncStatus.state = 'error';
      App.ghSyncStatus.lastError = err.message || String(err);
      App.updateGitHubSyncPill();
      if (!silent) App.toast('GitHub Pull failed: ' + App.ghSyncStatus.lastError, 'error');
      return false;
    } finally {
      syncBusy = false;
    }
  };

  App.pushToGitHub = async function (opts) {
    const silent = Boolean(opts && opts.silent);
    const cfg = App.loadGitHubSyncConfig();
    if (!cfg.owner || !cfg.repo) {
      if (!silent) App.toast('Enter your GitHub Owner & Repo in Team Sync first.', 'warn');
      return false;
    }
    if (!cfg.token || !cfg.token.trim()) {
      if (!silent) App.toast('Paste a GitHub Fine-Grained Token in Team Sync to push changes.', 'warn');
      return false;
    }
    if (syncBusy) return false;
    syncBusy = true;
    App.ghSyncStatus.state = 'syncing';
    App.updateGitHubSyncPill();

    try {
      // 1. Always fetch latest remote SHA & merge first so we never clobber a teammate's edit!
      const remote = await fetchRemoteFileMeta(cfg);
      if (remote.exists && remote.payload && remote.sha !== App.ghSyncStatus.lastSha) {
        App.mergeTeamPayloadIntoState(App.state, remote.payload, false);
        App.saveState(true, { skipAutoPush: true });
      }

      const payload = App.buildTeamSyncPayload(App.state, cfg.memberName);
      const contentB64 = utf8ToBase64(JSON.stringify(payload, null, 2));

      const owner = encodeURIComponent(cfg.owner.trim());
      const repo = encodeURIComponent(cfg.repo.trim());
      const path = cfg.filePath
        .trim()
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');

      const body = {
        message: `Sync EquityCraft updates (${cfg.memberName || 'Analyst'})`,
        content: contentB64,
        branch: (cfg.branch || 'main').trim()
      };
      if (remote.exists && remote.sha) body.sha = remote.sha;

      const putRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
        method: 'PUT',
        headers: Object.assign({ 'Content-Type': 'application/json' }, buildApiHeaders(cfg.token, false)),
        body: JSON.stringify(body)
      });

      if (!putRes.ok) {
        const errTxt = await putRes.text();
        throw new Error(`GitHub Push ${putRes.status}: ${errTxt.slice(0, 200)}`);
      }
      const resJson = await putRes.json();
      App.ghSyncStatus.lastSha = (resJson.content && resJson.content.sha) || '';
      App.ghSyncStatus.lastSyncedAt = payload.syncedAt;
      App.ghSyncStatus.lastAuthor = cfg.memberName || 'Analyst';
      App.ghSyncStatus.state = 'synced';
      App.ghSyncStatus.lastError = '';
      App.updateGitHubSyncPill();
      if (!silent) App.toast('Pushed updates to GitHub — your friend will see them automatically!');
      return true;
    } catch (err) {
      App.ghSyncStatus.state = 'error';
      App.ghSyncStatus.lastError = err.message || String(err);
      App.updateGitHubSyncPill();
      if (!silent) App.toast('GitHub Push failed: ' + App.ghSyncStatus.lastError, 'error');
      return false;
    } finally {
      syncBusy = false;
    }
  };

  // Debounced auto-push hook called by App.saveState() when Auto-Sync is enabled
  App.scheduleGitHubAutoPush = function () {
    const cfg = App.loadGitHubSyncConfig();
    if (!cfg.enabled || !cfg.autoSync || !cfg.owner || !cfg.repo || !cfg.token) return;
    if (autoPushTimer) clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => {
      App.pushToGitHub({ silent: true });
    }, 3500);
  };

  App.restartGitHubAutoPoll = function () {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
    const cfg = App.loadGitHubSyncConfig();
    if (!cfg.enabled || !cfg.owner || !cfg.repo) return;
    const ms = Math.max(12, Number(cfg.pollSeconds) || 25) * 1000;
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        App.pullFromGitHub({ silent: true });
      }
    }, ms);
  };

  App.updateGitHubSyncPill = function () {
    const btn = document.getElementById('btnTeamGitHubSync');
    if (!btn) return;
    const cfg = App.loadGitHubSyncConfig();
    if (!cfg.enabled || !cfg.owner || !cfg.repo) {
      btn.innerHTML = '☁ Team Sync';
      btn.title = 'Set up free two-way GitHub Team Sync with your friend';
      return;
    }
    if (App.ghSyncStatus.state === 'syncing') {
      btn.innerHTML = '↻ Syncing...';
    } else if (App.ghSyncStatus.state === 'error') {
      btn.innerHTML = '⚠ Sync Error';
      btn.title = App.ghSyncStatus.lastError || 'Check GitHub Sync settings';
    } else if (App.ghSyncStatus.state === 'synced') {
      btn.innerHTML = cfg.token ? '☁ Synced ✓' : '☁ Live Read ✓';
      btn.title = `Synced with ${cfg.owner}/${cfg.repo} (${App.ghSyncStatus.lastAuthor || 'Team'})`;
    } else {
      btn.innerHTML = '☁ GitHub Sync';
    }
  };

  /* --------------------------------------------------------------------------
     TEAM GITHUB SYNC MODAL (Setup + 1-Click Pull / Push)
     -------------------------------------------------------------------------- */
  App.openGitHubSyncModal = function () {
    const cfg = App.loadGitHubSyncConfig();
    const html = `
      <form id="ghSyncForm" class="modal-form">
        <p class="muted" style="margin:0;font-size:12.5px">
          <strong>Free Two-Way Sync via GitHub:</strong> Syncs all News, Images, Charts, Tables, Equity Reports, Technicals, and Glossary between you and your friend through <code>team-data.json</code> in your GitHub repo. Your personal AI keys &amp; token are <strong>never</strong> uploaded.
        </p>

        <label style="flex-direction:row;align-items:center;gap:8px;cursor:pointer">
          <input type="checkbox" id="ghEnabled" ${cfg.enabled ? 'checked' : ''} />
          <span><strong>Enable Two-Way GitHub Team Sync</strong></span>
        </label>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label>GitHub Username / Owner
            <input type="text" id="ghOwner" class="input-sm" value="${App.escapeHtml(cfg.owner || '')}" placeholder="e.g. yarra-dev" required />
          </label>
          <label>Repository Name
            <input type="text" id="ghRepo" class="input-sm" value="${App.escapeHtml(cfg.repo || '')}" placeholder="e.g. equity-research-studio" required />
          </label>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
          <label>Branch
            <input type="text" id="ghBranch" class="input-sm" value="${App.escapeHtml(cfg.branch || 'main')}" />
          </label>
          <label>Sync File Path
            <input type="text" id="ghPath" class="input-sm" value="${App.escapeHtml(cfg.filePath || 'team-data.json')}" />
          </label>
          <label>Your Name
            <input type="text" id="ghName" class="input-sm" value="${App.escapeHtml(cfg.memberName || 'Analyst')}" placeholder="e.g. Yarra" />
          </label>
        </div>

        <label>GitHub Fine-Grained Token (Required for Two-Way Editing; optional for Read-Only)
          <input type="password" id="ghToken" class="input-sm full-width" value="${App.escapeHtml(cfg.token || '')}" placeholder="github_pat_..." />
          <span class="muted" style="font-size:11.5px;font-weight:400">
            Create at GitHub → Settings → Developer settings → Fine-grained tokens → Select ONLY this repo → Permissions: <strong>Contents = Read and write</strong>. Share that same token privately with your friend so both of you can push &amp; pull!
          </span>
        </label>

        <label style="flex-direction:row;align-items:center;gap:8px;cursor:pointer">
          <input type="checkbox" id="ghAutoSync" ${cfg.autoSync !== false ? 'checked' : ''} />
          <span>Auto-Push my edits &amp; Auto-Pull teammate edits every 25 seconds</span>
        </label>

        ${
          App.ghSyncStatus.lastError
            ? `<div style="padding:8px 10px;border-radius:6px;background:var(--status-danger-bg);color:var(--status-danger);font-size:12px"><strong>Last Error:</strong> ${App.escapeHtml(
                App.ghSyncStatus.lastError
              )}</div>`
            : App.ghSyncStatus.lastSyncedAt
            ? `<div style="padding:8px 10px;border-radius:6px;background:var(--status-ok-bg);color:var(--status-ok);font-size:12px">Last synced by <strong>${App.escapeHtml(
                App.ghSyncStatus.lastAuthor || 'Team'
              )}</strong> at ${App.escapeHtml(new Date(App.ghSyncStatus.lastSyncedAt).toLocaleTimeString())}</div>`
            : ''
        }

        <div class="modal-actions" style="justify-content:space-between;flex-wrap:wrap">
          <div style="display:flex;gap:6px">
            <button type="button" class="btn-ghost-sm" id="btnGhPullNow">↓ Pull Latest</button>
            <button type="button" class="btn-gold-sm" id="btnGhPushNow">↑ Push My Changes</button>
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn-secondary" id="btnGhCancel">Close</button>
            <button type="submit" class="btn-primary">Save &amp; Sync</button>
          </div>
        </div>
      </form>
    `;

    App.openModal('Two-Way GitHub Team Sync', html);

    function readFormCfg() {
      return {
        enabled: document.getElementById('ghEnabled').checked,
        owner: document.getElementById('ghOwner').value.trim(),
        repo: document.getElementById('ghRepo').value.trim(),
        branch: document.getElementById('ghBranch').value.trim() || 'main',
        filePath: document.getElementById('ghPath').value.trim() || 'team-data.json',
        memberName: document.getElementById('ghName').value.trim() || 'Analyst',
        token: document.getElementById('ghToken').value.trim(),
        autoSync: document.getElementById('ghAutoSync').checked,
        pollSeconds: 25
      };
    }

    document.getElementById('btnGhCancel').onclick = App.closeModal;
    document.getElementById('btnGhPullNow').onclick = async () => {
      const next = readFormCfg();
      if (next.owner && next.repo) next.enabled = true;
      App.saveGitHubSyncConfig(next);
      await App.pullFromGitHub({ silent: false });
    };
    document.getElementById('btnGhPushNow').onclick = async () => {
      const next = readFormCfg();
      if (next.owner && next.repo) next.enabled = true;
      App.saveGitHubSyncConfig(next);
      await App.pushToGitHub({ silent: false });
    };
    document.getElementById('ghSyncForm').onsubmit = async (e) => {
      e.preventDefault();
      const next = readFormCfg();
      if (next.owner && next.repo && next.token) next.enabled = true;
      App.saveGitHubSyncConfig(next);
      App.closeModal();
      if (next.enabled && next.owner && next.repo) {
        const pulled = await App.pullFromGitHub({ silent: false });
        if (!pulled && next.token) {
          await App.pushToGitHub({ silent: false });
        }
      } else {
        App.toast('Saved GitHub Sync settings');
      }
    };
  };

  App.initGitHubSync = function () {
    App.updateGitHubSyncPill();
    const cfg = App.loadGitHubSyncConfig();
    if (cfg.enabled && cfg.owner && cfg.repo) {
      App.pullFromGitHub({ silent: true });
      App.restartGitHubAutoPoll();
    }
  };
})(window.EquityApp);
