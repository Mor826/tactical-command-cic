// オンライン機能モジュール（GA4 アクセス解析 ＆ GoogleスプレッドシートGAS オンライン司令官番付）
// ※ ID / URL が未設定（空文字）のままでもエラーゼロで通常プレイ・ローカルランキングが動作します。
window.CIC = window.CIC || {};
window.CIC.Online = (() => {
  // =========================================================================
  // ★ 公開設定：ご自身の ID / URL を貼り付けて push すると即稼働します
  //   詳しい手順は docs/ONLINE_SETUP.md を参照してください。
  // =========================================================================
  const ONLINE_CONFIG = {
    // Google Analytics 4 の測定 ID（例: 'G-XXXXXXXXXX'）
    GA4_MEASUREMENT_ID: 'G-0Y6RFCSMT0',
    // Google Apps Script（ウェブアプリ）の公開 URL（例: 'https://script.google.com/macros/s/xxxx/exec'）
    RANKING_API_URL: 'https://script.google.com/macros/s/AKfycbwRksbErDyUy_x_qHq-xnldbkYAbzIdKdz3KLl4i3p7Gl1VnHOMRIvpqnx6e4CHVQi_7Q/exec',
    // 本作の公開URL
    GAME_URL: 'https://mor826.github.io/tactical-command-cic/',
    // 姉妹作（1840年・分岐前の歴史）URL
    SISTER_GAME_URL: 'https://mor826.github.io/taisei_ringi/',
    // 姉妹作（分岐B［JPN］：ドイツ流・現代戦TD）URL
    SISTER_TD_URL: 'https://mor826.github.io/tactical-command-td/'
  };

  const STORAGE_CALLSIGN_KEY = 'cic_online_callsign_v1';
  const STORAGE_CLIENT_KEY = 'cic_online_client_id_v1';
  const submittedRuns = new Set();
  let analyticsInitialized = false;

  // ブラウザのローカルファイル起動（file://）か判定
  function isWebOrigin() {
    return typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
  }

  // 簡易匿名クライアントID（同一ブラウザでの自分の記録ハイライト＆連投防止用）
  function getClientId() {
    try {
      let cid = localStorage.getItem(STORAGE_CLIENT_KEY);
      if (!cid) {
        cid = 'c_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        localStorage.setItem(STORAGE_CLIENT_KEY, cid);
      }
      return cid;
    } catch (e) {
      return 'c_anon';
    }
  }

  function getSavedCallsign() {
    try {
      return localStorage.getItem(STORAGE_CALLSIGN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function saveCallsign(name) {
    try {
      localStorage.setItem(STORAGE_CALLSIGN_KEY, String(name || '').trim().slice(0, 12));
    } catch (e) {}
  }

  // =========================================================================
  // 1. Google Analytics 4（GA4）動的初期化 ＆ イベント送信
  // =========================================================================
  function isAnalyticsEnabled() {
    return isWebOrigin() && /^G-[A-Z0-9]+$/i.test(ONLINE_CONFIG.GA4_MEASUREMENT_ID.trim());
  }

  function initAnalytics() {
    if (analyticsInitialized || !isAnalyticsEnabled()) return;
    analyticsInitialized = true;
    const id = ONLINE_CONFIG.GA4_MEASUREMENT_ID.trim();
    try {
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id, { anonymize_ip: true });

      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      document.head.appendChild(script);
    } catch (e) {
      // ブロッカー等で読み込めなくてもゲーム進行に影響させない
    }
  }

  function trackEvent(eventName, params = {}) {
    if (!analyticsInitialized || typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', eventName, params);
    } catch (e) {}
  }

  // =========================================================================
  // 2. オンライン司令官番付（Google Apps Script + スプレッドシート）
  // =========================================================================
  function isRankingEnabled() {
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(ONLINE_CONFIG.RANKING_API_URL.trim());
  }

  function fetchWithTimeout(url, options = {}, timeoutMs = 9000) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const opts = controller ? { ...options, signal: controller.signal } : options;
    return fetch(url, opts).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  // ランキング一覧取得
  async function fetchRanking(limit = 20) {
    if (!isRankingEnabled()) {
      return { ok: false, reason: 'unconfigured', items: [], stats: null };
    }
    const base = ONLINE_CONFIG.RANKING_API_URL.trim();
    const sep = base.includes('?') ? '&' : '?';
    const url = `${base}${sep}action=list&limit=${encodeURIComponent(limit)}&cid=${encodeURIComponent(getClientId())}&_t=${Date.now()}`;
    try {
      const res = await fetchWithTimeout(url, { method: 'GET', mode: 'cors', cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || data.ok === false) {
        return { ok: false, reason: data?.error || 'api_error', items: [], stats: null };
      }
      return {
        ok: true,
        items: Array.isArray(data.items) ? data.items : [],
        stats: data.stats || null
      };
    } catch (err) {
      return { ok: false, reason: err?.name === 'AbortError' ? 'timeout' : 'network', items: [], stats: null };
    }
  }

  // スコア登録（CORSプリフライト回避のため text/plain JSON で送信）
  async function submitScore(entry, runId) {
    if (!isRankingEnabled()) {
      return { ok: false, reason: 'unconfigured' };
    }
    if (runId && submittedRuns.has(runId)) {
      return { ok: false, reason: 'already_submitted' };
    }

    const callsign = String(entry.callsign || 'COMMANDER').replace(/[\r\n\t]/g, ' ').trim().slice(0, 12) || 'COMMANDER';
    saveCallsign(callsign);

    const body = {
      action: 'submit',
      callsign: callsign,
      difficulty: String(entry.difficulty || 'NORMAL').slice(0, 12),
      score: Math.max(0, Math.min(200000, Math.round(Number(entry.score) || 0))),
      grandTitle: String(entry.grandTitle || '').slice(0, 64),
      statsText: String(entry.statsText || '').slice(0, 80),
      wins: Math.max(0, Math.min(6, Math.round(Number(entry.wins) || 0))),
      ff: Math.max(0, Math.min(999, Math.round(Number(entry.ff) || 0))),
      date: String(entry.date || '').slice(0, 16),
      clientId: getClientId()
    };

    try {
      const res = await fetchWithTimeout(ONLINE_CONFIG.RANKING_API_URL.trim(), {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || data.ok === false) {
        return { ok: false, reason: data?.error || 'api_error' };
      }
      if (runId) submittedRuns.add(runId);
      return {
        ok: true,
        rankPosition: data.rankPosition || null,
        totalPlays: data.totalPlays || null
      };
    } catch (err) {
      return { ok: false, reason: err?.name === 'AbortError' ? 'timeout' : 'network' };
    }
  }

  return {
    CONFIG: ONLINE_CONFIG,
    initAnalytics,
    trackEvent,
    isAnalyticsEnabled,
    isRankingEnabled,
    fetchRanking,
    submitScore,
    getSavedCallsign,
    saveCallsign
  };
})();
