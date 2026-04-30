// Popup script — YouTube Kids Safety Rater

const $ = id => document.getElementById(id);

const DEFAULTS = {
  ageGroup: 'elementary',
  childAge: 7,
  claudeApiKey: '',
  enabled: true,
  showScores: true,
  strictMode: false
};

async function loadSettings() {
  return new Promise(resolve => chrome.storage.sync.get(DEFAULTS, resolve));
}

async function saveSettings(settings) {
  return new Promise(resolve => chrome.storage.sync.set(settings, resolve));
}

function showStatus(msg, isError = false) {
  const el = $('statusMsg');
  el.textContent = msg;
  el.className = 'status-msg' + (isError ? ' error' : '');
  setTimeout(() => { el.textContent = ''; el.className = 'status-msg'; }, 3000);
}

function setAgeGroup(value) {
  document.querySelectorAll('input[name="ageGroup"]').forEach(radio => {
    radio.checked = radio.value === value;
  });
  document.querySelectorAll('.age-card').forEach(card => {
    card.style.borderColor = card.dataset.group === value ? 'var(--accent)' : '';
    card.style.background = card.dataset.group === value ? 'rgba(62,166,255,0.1)' : '';
  });
}

function getAgeGroup() {
  const checked = document.querySelector('input[name="ageGroup"]:checked');
  return checked ? checked.value : 'elementary';
}

async function init() {
  const settings = await loadSettings();

  // Apply saved state
  $('toggleEnabled').checked = settings.enabled;
  $('showScores').checked = settings.showScores;
  $('strictMode').checked = settings.strictMode;
  $('claudeApiKey').value = settings.claudeApiKey;
  setAgeGroup(settings.ageGroup);

  // Age card click handling (supplement the radio)
  document.querySelectorAll('.age-card').forEach(card => {
    card.addEventListener('click', () => setAgeGroup(card.dataset.group));
  });

  // Toggle API key visibility
  $('toggleKeyVisibility').addEventListener('click', () => {
    const input = $('claudeApiKey');
    input.type = input.type === 'password' ? 'text' : 'password';
  });

  // Save button
  $('saveBtn').addEventListener('click', async () => {
    const newSettings = {
      ageGroup: getAgeGroup(),
      enabled: $('toggleEnabled').checked,
      showScores: $('showScores').checked,
      strictMode: $('strictMode').checked,
      claudeApiKey: $('claudeApiKey').value.trim()
    };

    // Basic API key format validation
    const key = newSettings.claudeApiKey;
    if (key && !key.startsWith('sk-ant-')) {
      showStatus('API key should start with "sk-ant-"', true);
      return;
    }

    await saveSettings(newSettings);
    showStatus('Settings saved! Refresh YouTube to apply changes.');
  });

  // Clear cache button
  $('clearCacheBtn').addEventListener('click', async () => {
    const items = await new Promise(resolve => chrome.storage.local.get(null, resolve));
    const ratingKeys = Object.keys(items).filter(k => k.startsWith('rating_'));
    if (ratingKeys.length === 0) {
      showStatus('Cache is already empty.');
      return;
    }
    await new Promise(resolve => chrome.storage.local.remove(ratingKeys, resolve));
    showStatus(`Cleared ${ratingKeys.length} cached rating(s).`);
  });
}

document.addEventListener('DOMContentLoaded', init);
