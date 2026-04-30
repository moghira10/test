// YouTube Kids Safety Extension — Content Script

const RATING_CONFIG = {
  SAFE: { bg: '#1a7f3c', text: '#fff', emoji: '✅', label: 'Safe for Kids' },
  CAUTION: { bg: '#b07800', text: '#fff', emoji: '⚠️', label: 'Caution' },
  REVIEW: { bg: '#c05a00', text: '#fff', emoji: '🔍', label: 'Parent Review' },
  NOT_RECOMMENDED: { bg: '#c0392b', text: '#fff', emoji: '🚫', label: 'Not Recommended' }
};

const FACTOR_DEFINITIONS = [
  {
    key: 'visual_safety',
    label: 'Visual Safety',
    icon: '👁️',
    desc: 'Flashing lights, fast cuts, overwhelming colors'
  },
  {
    key: 'content_appropriateness',
    label: 'Content',
    icon: '📋',
    desc: 'Age-appropriate themes and topics'
  },
  {
    key: 'language_safety',
    label: 'Language',
    icon: '💬',
    desc: 'Appropriate vocabulary and tone'
  },
  {
    key: 'violence_score',
    label: 'Safe Content',
    icon: '🛡️',
    desc: 'No violence, scary or disturbing content'
  },
  {
    key: 'educational_value',
    label: 'Educational Value',
    icon: '📚',
    desc: 'Learning value and positive content'
  },
  {
    key: 'commercial_concerns',
    label: 'Low Ads/Pressure',
    icon: '🏷️',
    desc: 'Minimal commercial manipulation'
  }
];

const AGE_GROUP_LABELS = {
  toddler: 'Toddlers (0–2)',
  preschool: 'Preschool (3–5)',
  elementary: 'Early Elementary (6–8)',
  tween: 'Tweens (9–12)'
};

class YouTubeKidsSafety {
  constructor() {
    this.processedIds = new Set();
    this.settings = {};
    this.observer = null;
    this.pendingQueue = new Map();
    this.isActive = false;
  }

  async init() {
    this.settings = await this.loadSettings();
    if (!this.settings.enabled) return;
    this.isActive = true;
    this.startObserver();
    this.scanPage();
    this.listenForSettingsChanges();
  }

  async loadSettings() {
    return new Promise(resolve => {
      chrome.storage.sync.get(
        {
          ageGroup: 'elementary',
          childAge: 7,
          claudeApiKey: '',
          enabled: true,
          showScores: true,
          strictMode: false
        },
        resolve
      );
    });
  }

  listenForSettingsChanges() {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      let settingsChanged = false;
      for (const key of Object.keys(changes)) {
        if (key in this.settings) {
          this.settings[key] = changes[key].newValue;
          settingsChanged = true;
        }
      }
      if (settingsChanged) {
        // Clear cache keys for current age group and re-scan
        this.processedIds.clear();
        this.scanPage();
      }
    });
  }

  startObserver() {
    this.observer = new MutationObserver(mutations => {
      let hasNewNodes = false;
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          hasNewNodes = true;
          break;
        }
      }
      if (hasNewNodes) this.scanPage();
    });

    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  scanPage() {
    const selectors = [
      'ytd-rich-item-renderer',
      'ytd-video-renderer',
      'ytd-compact-video-renderer',
      'ytd-grid-video-renderer',
      'ytd-playlist-video-renderer',
      'ytd-reel-item-renderer'
    ];

    for (const selector of selectors) {
      for (const el of document.querySelectorAll(selector)) {
        this.processCard(el);
      }
    }

    // Also handle the main watch page video
    this.processWatchPage();
  }

  processWatchPage() {
    if (!location.pathname.startsWith('/watch')) return;
    const params = new URLSearchParams(location.search);
    const videoId = params.get('v');
    if (!videoId || this.processedIds.has(`watch_${videoId}`)) return;

    const titleEl = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1#title yt-formatted-string');
    const channelEl = document.querySelector('ytd-channel-name#channel-name a, #owner ytd-channel-name a');
    const descEl = document.querySelector('#description-inner, #description ytd-text-inline-expander');

    if (!titleEl) return;
    this.processedIds.add(`watch_${videoId}`);

    const metadata = {
      title: titleEl.textContent?.trim() || '',
      channel: channelEl?.textContent?.trim() || '',
      description: descEl?.textContent?.trim().slice(0, 500) || '',
      duration: ''
    };

    const insertTarget = document.querySelector('#below, ytd-watch-metadata');
    if (!insertTarget) return;

    const badge = this.createLoadingBadge();
    badge.style.marginBottom = '12px';
    insertTarget.prepend(badge);

    this.fetchRating(videoId, metadata).then(rating => {
      badge.replaceWith(this.buildBadgeElement(rating));
    }).catch(() => badge.remove());
  }

  extractVideoId(el) {
    const a = el.querySelector('a[href*="/watch?v="], a#video-title-link, a#video-title');
    if (!a) return null;
    const match = (a.href || '').match(/[?&]v=([^&#]+)/);
    return match ? match[1] : null;
  }

  extractMetadata(el) {
    const title =
      el.querySelector('#video-title')?.getAttribute('title') ||
      el.querySelector('#video-title')?.textContent?.trim() ||
      el.querySelector('a#video-title-link')?.getAttribute('title') ||
      '';

    const channel =
      el.querySelector('ytd-channel-name a')?.textContent?.trim() ||
      el.querySelector('#channel-name a')?.textContent?.trim() ||
      el.querySelector('.ytd-channel-name')?.textContent?.trim() ||
      '';

    const duration =
      el.querySelector('span.ytd-thumbnail-overlay-time-status-renderer, ytd-thumbnail-overlay-time-status-renderer span')
        ?.textContent?.trim() || '';

    return { title, channel, duration, description: '' };
  }

  async processCard(el) {
    const videoId = this.extractVideoId(el);
    if (!videoId) return;

    const cacheKey = `${videoId}_${this.settings.ageGroup}`;
    if (this.processedIds.has(cacheKey)) return;

    // Check if we already injected a badge
    if (el.querySelector('.yks-container')) return;

    const insertTarget =
      el.querySelector('#meta, #details, ytd-video-meta-block, #bottom-row, #metadata') ||
      el.querySelector('#dismissible');

    if (!insertTarget) return;

    this.processedIds.add(cacheKey);

    const metadata = this.extractMetadata(el);
    const badge = this.createLoadingBadge();
    insertTarget.appendChild(badge);

    try {
      const rating = await this.fetchRating(videoId, metadata);
      badge.replaceWith(this.buildBadgeElement(rating));
    } catch {
      badge.remove();
      this.processedIds.delete(cacheKey);
    }
  }

  async fetchRating(videoId, metadata) {
    // Check local cache
    const cacheKey = `rating_${videoId}_${this.settings.ageGroup}`;
    const cached = await new Promise(resolve => {
      chrome.storage.local.get(cacheKey, r => {
        const entry = r[cacheKey];
        if (entry && Date.now() - entry.ts < 86400000) resolve(entry.data);
        else resolve(null);
      });
    });
    if (cached) return cached;

    // Delegate to background service worker
    const rating = await new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(
        { type: 'RATE_VIDEO', videoId, metadata, settings: this.settings },
        response => {
          if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
          else resolve(response);
        }
      );
    });

    // Cache result
    chrome.storage.local.set({ [cacheKey]: { data: rating, ts: Date.now() } });
    return rating;
  }

  // ─── UI Builders ──────────────────────────────────────────────────────────

  createLoadingBadge() {
    const el = document.createElement('div');
    el.className = 'yks-loading';
    el.innerHTML = '<span class="yks-spinner"></span><span>Analyzing safety…</span>';
    return el;
  }

  buildBadgeElement(rating) {
    const cfg = RATING_CONFIG[rating.overall_rating] || RATING_CONFIG.CAUTION;
    const ageLabel = AGE_GROUP_LABELS[this.settings.ageGroup] || `Age ${this.settings.childAge}`;

    const container = document.createElement('div');
    container.className = 'yks-container';
    container.dataset.videoId = rating.videoId || '';

    // Detect dark/light theme
    const isDark = document.documentElement.getAttribute('dark') !== 'false';
    if (!isDark) container.dataset.theme = 'light';

    const scoreHtml = rating.overall_score !== undefined
      ? `<span class="yks-badge-score">${Math.round(rating.overall_score * 10) / 10}/10</span>`
      : '';

    container.innerHTML = `
      <div class="yks-badge" style="background:${cfg.bg};color:${cfg.text}" data-expanded="false" role="button" tabindex="0" aria-label="Kids safety rating: ${cfg.label}">
        <span class="yks-badge-icon" aria-hidden="true">${cfg.emoji}</span>
        <span class="yks-badge-label">${cfg.label}</span>
        ${this.settings.showScores ? scoreHtml : ''}
        <span class="yks-expand-btn" aria-hidden="true">▼</span>
      </div>
      <div class="yks-details" style="display:none" aria-live="polite">
        <div class="yks-details-inner">
          <div class="yks-age-label">Analysis for: ${ageLabel}</div>
          ${this.buildFactorsHtml(rating)}
          ${this.buildConcernsHtml(rating)}
          ${rating.justification ? `<div class="yks-justification">"${rating.justification}"</div>` : ''}
          <div class="yks-powered-by">${rating.source === 'heuristic' ? 'Keyword analysis' : 'Powered by Claude AI'}</div>
        </div>
      </div>
    `;

    const badge = container.querySelector('.yks-badge');
    const details = container.querySelector('.yks-details');
    const expandBtn = container.querySelector('.yks-expand-btn');

    const toggle = e => {
      e.stopPropagation();
      const open = badge.dataset.expanded === 'true';
      badge.dataset.expanded = String(!open);
      details.style.display = open ? 'none' : 'block';
      expandBtn.textContent = open ? '▼' : '▲';
    };

    badge.addEventListener('click', toggle);
    badge.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') toggle(e); });

    return container;
  }

  buildFactorsHtml(rating) {
    return FACTOR_DEFINITIONS
      .filter(f => rating[f.key] !== undefined)
      .map(f => {
        const score = Math.round(rating[f.key] * 10) / 10;
        const pct = score * 10;
        const color = score >= 7.5 ? '#2d9e4e' : score >= 5 ? '#f5a623' : '#e74c3c';
        return `
          <div class="yks-factor">
            <div class="yks-factor-header">
              <span>${f.icon} ${f.label}</span>
              <span class="yks-factor-score" style="color:${color}">${score}/10</span>
            </div>
            <div class="yks-progress">
              <div class="yks-progress-bar" style="width:${pct}%;background:${color}"></div>
            </div>
            <div class="yks-factor-desc">${f.desc}</div>
          </div>
        `;
      })
      .join('');
  }

  buildConcernsHtml(rating) {
    if (!rating.key_concerns?.length) return '';
    return `
      <div class="yks-concerns">
        <strong>⚠ Concerns</strong>
        <ul>${rating.key_concerns.map(c => `<li>${c}</li>`).join('')}</ul>
      </div>
    `;
  }
}

// ─── Initialise & handle YouTube SPA navigation ─────────────────────────────

let instance = null;

function launchOrRefresh() {
  if (instance) {
    instance.processedIds.clear();
    instance.scanPage();
  } else {
    instance = new YouTubeKidsSafety();
    instance.init();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', launchOrRefresh);
} else {
  launchOrRefresh();
}

// YouTube is a SPA — re-scan on URL changes
let _lastUrl = location.href;
new MutationObserver(() => {
  if (location.href !== _lastUrl) {
    _lastUrl = location.href;
    setTimeout(launchOrRefresh, 800);
  }
}).observe(document, { subtree: true, childList: true });
