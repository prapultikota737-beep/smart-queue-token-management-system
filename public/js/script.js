/* script.js
   Central frontend script for SmartQueue
   - No imports
   - Initializes Socket.IO once and attaches to window.SmartQueue.socket
   - Listens for "queueUpdate" and updates all pages/elements by ID
   - Adds UI handlers (generate, next, reset, export, history, settings)
   - Uses Chart.js if canvases exist
   - Uses GSAP if available for non-blocking animations
   - History persisted in localStorage (client-side) as requested
   - Does not modify backend or require backend changes
*/

(function () {
  'use strict';

  // Wait until DOM is ready
  document.addEventListener('DOMContentLoaded', () => {
    // Helper selectors
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => Array.from(document.querySelectorAll(sel));
    const byId = (id) => document.getElementById(id) || null;

    // Globals
    window.SmartQueue = window.SmartQueue || {};
    if (!window.SmartQueue.socket) {
      // Initialize socket.io (server serves /socket.io/socket.io.js)
      try {
        window.SmartQueue.socket = io();
      } catch (err) {
        console.error('Socket.IO initialization failed:', err);
        // Show user-visible toast if possible
        showToast('Error', 'Realtime connection unavailable', 'danger');
        return;
      }
    }
    const socket = window.SmartQueue.socket;

    // Feature flags from settings (persisted)
    const SETTINGS_KEY = 'sq_settings_v1';
    const HISTORY_KEY = 'sq_history_v1';
    const DEFAULT_SETTINGS = {
      dark: true,
      sounds: true,
      animations: true,
      autoRefresh: false
    };

    function loadSettings() {
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        return raw ? Object.assign({}, DEFAULT_SETTINGS, JSON.parse(raw)) : Object.assign({}, DEFAULT_SETTINGS);
      } catch (e) {
        return Object.assign({}, DEFAULT_SETTINGS);
      }
    }
    function saveSettings(s) {
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
    }
    const Settings = loadSettings();
    window.SmartQueue.settings = Settings;

    // Utility: safe text update
    function setText(idOrEl, value) {
      const el = typeof idOrEl === 'string' ? byId(idOrEl) : idOrEl;
      if (!el) return;
      el.textContent = value == null ? '' : String(value);
    }

    // Utility: escape HTML
    function escapeHtml(str) {
      if (str == null) return '';
      return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
    }

    // Toast system (aria-live)
    const TOAST_CONTAINER_ID = 'sq-toast-container';
    function getToastContainer() {
      let c = document.getElementById(TOAST_CONTAINER_ID);
      if (!c) {
        c = document.createElement('div');
        c.id = TOAST_CONTAINER_ID;
        c.setAttribute('aria-live', 'polite');
        c.style.position = 'fixed';
        c.style.right = '16px';
        c.style.bottom = '16px';
        c.style.zIndex = '2147483647';
        document.body.appendChild(c);
      }
      return c;
    }

    function showToast(title, message = '', type = 'info', timeout = 3800) {
      const container = getToastContainer();
      const card = document.createElement('div');
      card.className = 'sq-toast-card';
      card.style.minWidth = '220px';
      card.style.padding = '10px 12px';
      card.style.marginTop = '10px';
      card.style.borderRadius = '10px';
      card.style.color = '#eaf0ff';
      card.style.background = type === 'danger' ? 'linear-gradient(90deg,#ff6b6b,#ff4b4b)' : (type === 'success' ? 'linear-gradient(90deg,#2fd36f,#00c27a)' : 'linear-gradient(90deg,#6c6cff,#7b3cff)');
      card.style.boxShadow = '0 8px 30px rgba(2,6,23,0.6)';
      card.style.fontFamily = 'Poppins, system-ui, sans-serif';
      card.innerHTML = `<div style="font-weight:700;font-size:13px">${escapeHtml(title)}</div><div style="font-size:13px;opacity:0.95;margin-top:4px">${escapeHtml(message)}</div>`;
      container.appendChild(card);
      // entrance animation
      if (window.gsap) window.gsap.from(card, { opacity: 0, y: 10, duration: 0.45, ease: 'power3.out' });
      else { card.style.opacity = '0'; card.style.transform = 'translateY(8px)'; requestAnimationFrame(() => { card.style.transition = 'all 360ms ease'; card.style.opacity = '1'; card.style.transform = 'translateY(0)'; }); }
      setTimeout(() => {
        if (window.gsap) window.gsap.to(card, { opacity: 0, y: 10, duration: 0.35, onComplete: () => card.remove() });
        else { card.style.opacity = '0'; card.style.transform = 'translateY(8px)'; setTimeout(() => card.remove(), 360); }
      }, timeout);
    }

    // Audio notification (WebAudio)
    let audioCtx = null;
    function playNotificationSound(kind = 'short') {
      if (!Settings.sounds) return;
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const ctx = audioCtx;
        const o1 = ctx.createOscillator();
        const g = ctx.createGain();
        o1.type = 'sine';
        if (kind === 'short') {
          o1.frequency.value = 880;
          g.gain.value = 0.0001;
          o1.connect(g); g.connect(ctx.destination);
          o1.start();
          g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02);
          o1.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.18);
          g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.9);
          setTimeout(() => { try { o1.stop(); } catch (e) { } }, 1000);
        } else {
          // long tone
          const o2 = ctx.createOscillator();
          o1.frequency.value = 660; o2.frequency.value = 880;
          o1.type = 'sine'; o2.type = 'sine';
          o1.connect(g); o2.connect(g); g.connect(ctx.destination);
          g.gain.value = 0.0001;
          o1.start(); o2.start();
          g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
          setTimeout(() => { try { o1.stop(); o2.stop(); } catch (e) { } }, 1200);
        }
      } catch (e) {
        // ignore
        console.warn('Audio failed', e);
      }
    }

    // Speech announcement
    function announceToken(token, counterLabel = 'Counter 1') {
      if (!Settings.sounds) return;
      try {
        const text = `Token Number ${token}, please proceed to ${counterLabel}.`;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-US';
        utter.rate = 1;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
      } catch (e) { /* ignore */ }
    }

    // Charts - initialize if canvases exist
    const charts = {};
    function initChart(id, config) {
      const el = byId(id);
      if (!el) return null;
      try {
        const ctx = el.getContext('2d');
        charts[id] = new Chart(ctx, config);
        return charts[id];
      } catch (e) {
        console.warn('Chart init failed for', id, e);
        return null;
      }
    }
    // Index sparkline (optional)
    initChart('sparkChart', {
      type: 'line',
      data: { labels: [], datasets: [{ data: [], borderWidth: 2, borderColor: '#7b6cff', backgroundColor: 'rgba(123,108,255,0.12)', fill: true, tension: 0.35, pointRadius: 0 }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { x: { display: false }, y: { display: false } } }
    });
    // Admin chart
    initChart('adminChart', {
      type: 'bar',
      data: { labels: [], datasets: [{ label: 'Tokens', data: [], backgroundColor: '#6c6cff' }] },
      options: { responsive: true, plugins: { legend: { display: false } } }
    });
    // Queue chart (on queue page)
    initChart('queueChart', {
      type: 'line',
      data: { labels: [], datasets: [{ label: 'Waiting', data: [], borderColor: '#7b6cff', backgroundColor: 'rgba(123,108,255,0.12)', fill: true, tension: 0.35 }] },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });

    // State snapshot (last queueUpdate)
    window.SmartQueue.lastUpdate = window.SmartQueue.lastUpdate || { ts: 0, payload: null };

    // History functions (localStorage)
    function loadHistory() {
      try {
        const raw = localStorage.getItem(HISTORY_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch (e) { return []; }
    }
    function saveHistory(arr) {
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(arr)); } catch (e) { /* ignore */ }
    }
    function addHistoryRecord(token) {
      const d = new Date();
      const rec = { token: token, date: d.toLocaleDateString(), time: d.toLocaleTimeString(), status: 'Served' };
      const arr = loadHistory();
      arr.push(rec);
      saveHistory(arr);
    }

    // Common renderer when queueUpdate arrives
    function handleQueueUpdate(payload) {
      if (!payload || typeof payload !== 'object') return;
      window.SmartQueue.lastUpdate = { ts: Date.now(), payload: payload };

      // Normalize fields
      const currentToken = ('currentToken' in payload) ? payload.currentToken : null;
      const waitingCount = ('waitingCount' in payload) ? Number(payload.waitingCount) : (Array.isArray(payload.queueList) ? payload.queueList.length : 0);
      const queueList = Array.isArray(payload.queueList) ? payload.queueList : [];
      const lastToken = ('lastToken' in payload) ? payload.lastToken : null;

      // Update customer page IDs if present
      const customerCurrent = byId('current-token');
      const waitingEl = byId('waiting-count');
      const estimated = byId('estimated-wait');
      const recentList = byId('recent-list');
      const progress = byId('queue-progress');

      if (customerCurrent) {
        customerCurrent.textContent = currentToken != null ? String(currentToken) : '--';
        customerCurrent.setAttribute('aria-live', 'polite');
        if (window.gsap && Settings.animations) window.gsap.fromTo(customerCurrent, { scale: 0.96, opacity: 0.9 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'power2.out' });
      }

      if (waitingEl) waitingEl.textContent = String(waitingCount || 0);
      if (estimated) {
        const mins = Math.max(0, Math.round((waitingCount || 0) * 3));
        estimated.textContent = `${mins} min`;
      }
      if (progress) {
        if (lastToken && lastToken > 0) {
          const served = Math.max(0, Number(lastToken) - (waitingCount || 0));
          const percent = Math.min(100, Math.round((served / Math.max(1, lastToken)) * 100));
          progress.style.width = `${percent}%`;
        } else {
          progress.style.width = queueList.length ? '40%' : '0%';
        }
      }

      // Recent list: show up to 6 latest tokens (no demo)
      if (recentList) {
        recentList.innerHTML = '';
        const show = Math.min(6, queueList.length);
        if (show === 0) {
          const li = document.createElement('li');
          li.className = 'recent-placeholder small text-muted';
          li.textContent = 'No recent tokens';
          recentList.appendChild(li);
        } else {
          for (let i = 0; i < show; i++) {
            const item = queueList[queueList.length - 1 - i];
            const token = (typeof item === 'object') ? (item.token ?? item.id ?? item.number ?? item.value ?? '') : item;
            const timeStr = (typeof item === 'object' && (item.time || item.issuedAt)) ? (new Date(item.time || item.issuedAt)).toLocaleTimeString() : '';
            const li = document.createElement('li');
            li.className = 'recent-item';
            li.innerHTML = `<div><strong>#${escapeHtml(String(token))}</strong><div class="small text-muted">${escapeHtml(timeStr)}</div></div><div class="small text-muted">Waiting</div>`;
            recentList.appendChild(li);
            if (window.gsap && Settings.animations) window.gsap.from(li, { opacity: 0, y: 8, duration: 0.45, ease: 'power3.out' });
          }
        }
      }

      // Admin elements
      const adminCurrent = byId('admin-current-token');
      const adminWaiting = byId('admin-waiting');
      const adminTotal = byId('admin-total');
      const queueTableContainer = byId('queue-table'); // expected to be tbody or container
      const activityTimeline = byId('activity-timeline');

      if (adminCurrent) adminCurrent.textContent = currentToken != null ? String(currentToken) : '--';
      if (adminWaiting) adminWaiting.textContent = String(waitingCount || 0);
      if (adminTotal) adminTotal.textContent = lastToken != null ? String(lastToken) : String(queueList.length);

      // Update queue table if present
      if (queueTableContainer) {
        // find tbody if provided table element
        let tbody = null;
        if (queueTableContainer.tagName && queueTableContainer.tagName.toLowerCase() === 'tbody') tbody = queueTableContainer;
        else if (queueTableContainer.tagName && queueTableContainer.tagName.toLowerCase() === 'table') tbody = queueTableContainer.querySelector('tbody');
        else {
          tbody = queueTableContainer.querySelector && queueTableContainer.querySelector('tbody');
        }
        // if no tbody found, create one
        if (!tbody) {
          queueTableContainer.innerHTML = `<table class="table table-borderless"><thead><tr><th>Token</th><th>Issued</th><th>Status</th></tr></thead><tbody></tbody></table>`;
          tbody = queueTableContainer.querySelector('tbody');
        }
        tbody.innerHTML = '';
        // render up to 500 rows defensively
        const rows = queueList.slice(0, 500);
        if (rows.length === 0) {
          const tr = document.createElement('tr');
          tr.innerHTML = `<td colspan="3" class="small text-muted">No customers in queue</td>`;
          tbody.appendChild(tr);
        } else {
          // default sorting: ascending numeric if possible
          for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const token = (typeof r === 'object') ? (r.token ?? r.id ?? r.number ?? r.value ?? '') : r;
            const issued = (typeof r === 'object' && (r.time || r.issuedAt)) ? new Date(r.time || r.issuedAt).toLocaleString() : '';
            const status = (currentToken != null && String(token) === String(currentToken)) ? 'Serving' : 'Waiting';
            const tr = document.createElement('tr');
            tr.innerHTML = `<td><strong>#${escapeHtml(String(token))}</strong></td><td class="small text-muted">${escapeHtml(issued)}</td><td class="small text-muted">${escapeHtml(status)}</td>`;
            tbody.appendChild(tr);
          }
        }
      }

      // Activity timeline: append a simple "updated" entry
      if (activityTimeline) {
        const li = document.createElement('li');
        li.style.padding = '8px 0';
        li.style.borderBottom = '1px dashed rgba(255,255,255,0.03)';
        li.innerHTML = `<div style="font-size:13px"><strong>Queue updated</strong></div><div class="small text-muted">${new Date().toLocaleTimeString()}</div>`;
        activityTimeline.prepend(li);
        // limit size
        while (activityTimeline.children.length > 200) activityTimeline.removeChild(activityTimeline.lastChild);
      }

      // Display page: update display-specific elements if present
      const displayToken = byId('display-token');
      const displayCounter = byId('display-counter');
      const displayWait = byId('display-wait');
      if (displayToken) {
        if (currentToken != null) {
          displayToken.textContent = String(currentToken);
          if (window.gsap && Settings.animations) window.gsap.fromTo(displayToken, { scale: 0.92, opacity: 0.6 }, { scale: 1, opacity: 1, duration: 0.6, ease: 'elastic.out(1,0.6)' });
          if (Settings.sounds) playNotificationSound('long');
        } else {
          displayToken.textContent = '--';
        }
      }
      if (displayCounter) displayCounter.textContent = `Counter • ${payload.counter ?? '1'}`;
      if (displayWait) displayWait.textContent = `Waiting: ${waitingCount || 0}`;

      // Charts update: push data point if charts exist
      try {
        // sparkChart: use queueList length or lastToken
        const nowLabel = new Date().toLocaleTimeString();
        const waitingValue = waitingCount || 0;
        ['sparkChart', 'queueChart', 'adminChart'].forEach((cid) => {
          const ch = charts[cid];
          if (!ch) return;
          ch.data.labels.push(nowLabel);
          // choose data series
          if (cid === 'adminChart') {
            ch.data.datasets[0].data.push(lastToken != null ? Number(lastToken) : waitingValue);
          } else {
            ch.data.datasets[0].data.push(waitingValue);
          }
          if (ch.data.labels.length > 20) {
            ch.data.labels.shift(); ch.data.datasets[0].data.shift();
          }
          ch.update('none');
        });
      } catch (e) {
        // ignore chart errors
        console.warn('Chart update error', e);
      }

      // History: detect token served (previous current -> now different)
      try {
        const prev = window.SmartQueue._prevCurrent ?? null;
        if (prev != null && prev !== currentToken) {
          // prev was just served
          addHistoryRecord(prev);
        }
        window.SmartQueue._prevCurrent = currentToken;
      } catch (e) { /* ignore */ }

      // Save esp32 status if provided
      if (payload.esp32Status) {
        const espEls = $$('#esp32-status, #esp32-status-settings');
        espEls.forEach(e => e.textContent = payload.esp32Status);
      }

      // If payload indicates an alert or new serving event, play sound / announce
      if (payload.alert && Settings.sounds) playNotificationSound('short');

      // done
    } // end handleQueueUpdate

    // Attach socket handlers
    socket.on('connect', () => {
      showToast('Connected', 'Realtime connection established', 'success');
    });
    socket.on('disconnect', (reason) => {
      showToast('Disconnected', 'Realtime disconnected', 'danger');
    });
    socket.on('connect_error', (err) => {
      console.error('connect_error', err);
      showToast('Connection error', 'Unable to connect to realtime server', 'danger');
    });
    socket.on('queueUpdate', (payload) => {
      try {
        handleQueueUpdate(payload || {});
      } catch (e) {
        console.error('queueUpdate handler failed', e);
      }
    });

    // UI actions binding (single sources)
    function bindButton(id, eventName, confirmMessage = null, announce = false) {
      const btn = byId(id);
      if (!btn) return;
      btn.addEventListener('click', () => {
        if (confirmMessage && !confirm(confirmMessage)) return;
        // attempt to emit with ack
        try {
          // prefer ack if backend supports it
          const ackTimeout = 6000;
          if (typeof socket.timeout === 'function') {
            socket.timeout(ackTimeout).emit(eventName, (err, resp) => {
              if (err) showToast('Error', `${eventName} not acknowledged`, 'danger');
              else showToast('Success', `${eventName} sent`, 'success');
            });
          } else {
            socket.emit(eventName);
            showToast('Sent', `${eventName} emitted`, 'info');
          }
        } catch (e) {
          console.error('Emit failed', e);
          try { socket.emit(eventName); showToast('Sent', `${eventName} emitted`, 'info'); } catch (err) { showToast('Error', 'Could not send request', 'danger'); }
        }
        if (announce && window.SmartQueue._prevCurrent != null) {
          announceToken(window.SmartQueue._prevCurrent);
        }
      });
    }

    // Customer page generate
    const generateBtn = byId('generate-btn');
    if (generateBtn) {
      generateBtn.addEventListener('click', () => {
        try { socket.emit('generateToken'); showToast('Requested', 'Generating token...', 'info'); } catch (e) { showToast('Error', 'Could not send generate request', 'danger'); }
      });
    }

    // Admin controls
    bindButton('admin-generate', 'generateToken');
    bindButton('admin-next', 'nextToken', null, true);
    bindButton('admin-reset', 'resetQueue', 'Reset the queue? This cannot be undone.');

    // Queue page controls
    bindButton('queue-next', 'nextToken', null, true);
    bindButton('queue-reset', 'resetQueue', 'Reset the queue? This cannot be undone.');

    // Queue refresh actions (non-destructive)
    const refreshIds = ['queue-refresh', 'queue-refresh-2'];
    refreshIds.forEach(id => {
      const el = byId(id);
      if (!el) return;
      el.addEventListener('click', () => {
        // Some backends accept a requestQueue; try emitting but it's optional.
        try { socket.emit('requestQueue'); showToast('Refresh', 'Requested latest queue state', 'info'); } catch (e) { showToast('Refresh', 'Refresh request failed', 'danger'); }
      });
    });

    // Queue export
    const queueExport = byId('queue-export');
    if (queueExport) {
      queueExport.addEventListener('click', () => {
        const last = window.SmartQueue.lastUpdate && window.SmartQueue.lastUpdate.payload ? window.SmartQueue.lastUpdate.payload : null;
        const list = last && Array.isArray(last.queueList) ? last.queueList : [];
        const rows = list.map(i => {
          const token = (typeof i === 'object') ? (i.token ?? i.id ?? i.number ?? i.value ?? '') : i;
          const issued = (typeof i === 'object' && (i.time || i.issuedAt)) ? new Date(i.time || i.issuedAt).toISOString() : '';
          return [token, issued];
        });
        const csv = [['Token', 'IssuedAt'], ...rows].map(r => r.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `queue-export-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        showToast('Exported', 'Queue exported to CSV', 'success');
      });
    }

    // Queue delete attempt (emits deleteToken for backend support; if backend doesn't support, nothing changes)
    document.addEventListener('click', (ev) => {
      const btn = ev.target.closest && ev.target.closest('.btn-delete');
      if (!btn) return;
      const token = btn.getAttribute('data-token');
      if (!token) return;
      if (!confirm(`Delete token #${token}? This requires backend support and may fail if not implemented.`)) return;
      try { socket.emit('deleteToken', { token }); showToast('Delete requested', `Requested deletion of #${token}`, 'info'); } catch (e) { showToast('Error', 'Delete request failed', 'danger'); }
    });

    // Queue copy token
    document.addEventListener('click', (ev) => {
      const btn = ev.target.closest && ev.target.closest('.btn-copy');
      if (!btn) return;
      const token = btn.getAttribute('data-token');
      if (!token) return;
      navigator.clipboard?.writeText(String(token)).then(() => showToast('Copied', `#${token} copied to clipboard`, 'success')).catch(() => showToast('Copy failed', 'Clipboard unavailable', 'danger'));
    });

    // History page: export / clear
    const historyExport = byId('history-export');
    const historyClear = byId('history-clear');
    const historySearch = byId('history-search');
    const historyTable = byId('history-table');

    function renderHistory(filter = '') {
      if (!historyTable) return;
      const arr = loadHistory().slice().reverse();
      historyTable.innerHTML = '';
      const term = (filter || '').toLowerCase();
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (term && !([String(it.token), it.date, it.time, it.status].join(' ').toLowerCase().includes(term))) continue;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td><strong>#${escapeHtml(String(it.token))}</strong></td><td class="small text-muted">${escapeHtml(it.date)}</td><td class="small text-muted">${escapeHtml(it.time)}</td><td class="small text-muted">${escapeHtml(it.status)}</td>`;
        historyTable.appendChild(tr);
      }
      if (!historyTable.children.length) historyTable.innerHTML = '<tr><td colspan="4" class="small text-muted">No history records</td></tr>';
    }
    if (historyExport) {
      historyExport.addEventListener('click', () => {
        const arr = loadHistory();
        const csv = [['Token', 'Date', 'Time', 'Status'], ...arr.map(r => [r.token, r.date, r.time, r.status])].map(r => r.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `smartqueue-history-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        showToast('Exported', 'History exported to CSV', 'success');
      });
    }
    if (historyClear) {
      historyClear.addEventListener('click', () => {
        if (!confirm('Clear all history stored in this browser?')) return;
        try { localStorage.removeItem(HISTORY_KEY); renderHistory(historySearch ? historySearch.value : ''); showToast('Cleared', 'Local history cleared', 'success'); } catch (e) { showToast('Error', 'Could not clear history', 'danger'); }
      });
    }
    if (historySearch) {
      historySearch.addEventListener('input', () => renderHistory(historySearch.value));
      renderHistory('');
    }

    // Settings page: map inputs
    const settingsDark = byId('toggle-dark');
    const settingsSounds = byId('toggle-sounds');
    const settingsAnimations = byId('toggle-animations');
    const settingsAutoRefresh = byId('toggle-autorefresh');
    const esp32Refresh = byId('esp32-refresh');
    const esp32Test = byId('esp32-test');
    const resetQueueBtn = byId('settings-reset-queue');
    const clearHistoryBtn = byId('settings-clear-history');

    function applySettingsToUI() {
      if (settingsDark) settingsDark.checked = !!Settings.dark;
      if (settingsSounds) settingsSounds.checked = !!Settings.sounds;
      if (settingsAnimations) settingsAnimations.checked = !!Settings.animations;
      if (settingsAutoRefresh) settingsAutoRefresh.checked = !!Settings.autoRefresh;
      // Apply dark class for quick theming
      if (Settings.dark) document.documentElement.classList.add('sq-dark');
      else document.documentElement.classList.remove('sq-dark');
      // Enable/disable animations flag
      window.SmartQueue.animations = !!Settings.animations;
    }
    applySettingsToUI();

    if (settingsDark) {
      settingsDark.addEventListener('change', (e) => {
        Settings.dark = !!e.target.checked; saveSettings(Settings); applySettingsToUI(); showToast('Theme', Settings.dark ? 'Dark mode enabled' : 'Light mode enabled', 'success');
      });
    }
    if (settingsSounds) {
      settingsSounds.addEventListener('change', (e) => {
        Settings.sounds = !!e.target.checked; saveSettings(Settings); showToast('Sounds', Settings.sounds ? 'Enabled' : 'Disabled', 'info');
      });
    }
    if (settingsAnimations) {
      settingsAnimations.addEventListener('change', (e) => {
        Settings.animations = !!e.target.checked; saveSettings(Settings); applySettingsToUI(); showToast('Animations', Settings.animations ? 'Enabled' : 'Disabled', 'info');
      });
    }
    if (settingsAutoRefresh) {
      settingsAutoRefresh.addEventListener('change', (e) => {
        Settings.autoRefresh = !!e.target.checked; saveSettings(Settings); showToast('Auto Refresh', Settings.autoRefresh ? 'Enabled' : 'Disabled', 'info');
      });
    }

    if (esp32Refresh) {
      esp32Refresh.addEventListener('click', () => {
        try { socket.emit('requestEsp32'); showToast('ESP32', 'Requested ESP32 status (frontend request)', 'info'); } catch (e) { showToast('ESP32', 'Request failed', 'danger'); }
      });
    }
    if (esp32Test) {
      esp32Test.addEventListener('click', () => {
        try { socket.emit('esp32Ping'); showToast('ESP32', 'Ping request sent (frontend-only)', 'info'); } catch (e) { showToast('ESP32', 'Ping failed', 'danger'); }
      });
    }
    if (resetQueueBtn) {
      resetQueueBtn.addEventListener('click', () => {
        if (!confirm('Reset the queue? This action cannot be undone.')) return;
        try { socket.emit('resetQueue'); showToast('Reset', 'Queue reset requested', 'success'); } catch (e) { showToast('Reset', 'Reset request failed', 'danger'); }
      });
    }
    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener('click', () => {
        if (!confirm('Clear local history?')) return;
        localStorage.removeItem(HISTORY_KEY); showToast('Cleared', 'Local history removed', 'success');
      });
    }

    // Display page: allow double-click fullscreen
    const displayWrap = byId('display-token');
    if (displayWrap) {
      document.body.addEventListener('dblclick', () => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
        else document.exitFullscreen?.();
      });
    }

    // Admin page: export button (if any)
    const exportBtn = byId('export-btn');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const last = window.SmartQueue.lastUpdate && window.SmartQueue.lastUpdate.payload ? window.SmartQueue.lastUpdate.payload : null;
        const rows = (last && Array.isArray(last.queueList) ? last.queueList : []).map(i => {
          const token = (typeof i === 'object') ? (i.token ?? i.id ?? i.number ?? i.value ?? '') : i;
          const issued = (typeof i === 'object' && (i.time || i.issuedAt)) ? new Date(i.time || i.issuedAt).toISOString() : '';
          return [token, issued];
        });
        const csv = [['Token', 'IssuedAt'], ...rows].map(r => r.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `smartqueue-report-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        showToast('Exported', 'CSV downloaded', 'success');
      });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'g' || e.key === 'G') {
        // prefer customer generate-btn then admin-generate
        if (byId('generate-btn')) byId('generate-btn').click();
        else if (byId('admin-generate')) byId('admin-generate').click();
      }
      if (e.key === 'n' || e.key === 'N') {
        if (byId('admin-next')) byId('admin-next').click();
        else if (byId('queue-next')) byId('queue-next').click();
      }
    });

    // Expose API
    window.SmartQueue.showToast = showToast;
    window.SmartQueue.getSettings = () => Settings;
    window.SmartQueue.setSettings = (s) => { Object.assign(Settings, s); saveSettings(Settings); applySettingsToUI(); };

    // Initial request for state (some backends send state on connect; this is optional)
    try { socket.emit('requestQueue'); } catch (e) { /* ignore */ }

    // Ensure any existing pages get initial render if server hasn't pushed yet by using cached lastUpdate if provided
    if (window.SmartQueue.lastUpdate && window.SmartQueue.lastUpdate.payload) {
      handleQueueUpdate(window.SmartQueue.lastUpdate.payload);
    }

    // End DOMContentLoaded
  }); // DOM ready
})();