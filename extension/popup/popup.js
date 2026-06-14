/**
 * CodeLens.ai — Popup Script
 * Handles user interaction, platform detection, code extraction trigger,
 * and communication with the service worker.
 */

// ─── DOM Elements ─────────────────────────────────────────────────────────────

const analyzeBtn = document.getElementById('analyze-btn');
const btnContent = analyzeBtn.querySelector('.btn-content');
const btnLoader = analyzeBtn.querySelector('.btn-loader');
const platformBadge = document.getElementById('platform-badge');
const platformName = document.getElementById('platform-name');
const platformDot = platformBadge.querySelector('.badge-dot');
const langBadge = document.getElementById('lang-badge');
const detectedLang = document.getElementById('detected-lang');
const statusArea = document.getElementById('status-area');
const statusMsg = document.getElementById('status-msg');
const settingsBtn = document.getElementById('settings-btn');
const settingsPanel = document.getElementById('settings-panel');
const apiUrlInput = document.getElementById('api-url');
const saveSettingsBtn = document.getElementById('save-settings');
const cancelSettingsBtn = document.getElementById('cancel-settings');
const recentSection = document.getElementById('recent-section');
const viewResultsBtn = document.getElementById('view-results-btn');
const viewHistoryBtn = document.getElementById('view-history-btn');

// ─── Default API URL ──────────────────────────────────────────────────────────

const DEFAULT_API_URL = 'http://localhost:8000';

// ─── Platform Detection Map ──────────────────────────────────────────────────

const PLATFORM_MAP = {
  'leetcode.com':        { name: 'LeetCode',       icon: '🟡' },
  'hackerrank.com':      { name: 'HackerRank',     icon: '🟢' },
  'codechef.com':        { name: 'CodeChef',       icon: '🟤' },
  'codeforces.com':      { name: 'Codeforces',     icon: '🔵' },
  'geeksforgeeks.org':   { name: 'GeeksforGeeks',  icon: '🟢' },
  'atcoder.jp':          { name: 'AtCoder',        icon: '⚪' },
};

// ─── Initialization ──────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  await detectPlatform();
  await checkRecentResults();
});

/**
 * Load saved settings from chrome.storage.
 */
async function loadSettings() {
  try {
    const data = await chrome.storage.local.get(['apiUrl']);
    apiUrlInput.value = data.apiUrl || DEFAULT_API_URL;
  } catch {
    apiUrlInput.value = DEFAULT_API_URL;
  }
}

/**
 * Detect which coding platform the user is currently on.
 */
async function detectPlatform() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      showPlatformStatus('Not on a coding site', false);
      return;
    }

    const url = new URL(tab.url);
    const hostname = url.hostname.replace('www.', '');

    let detected = null;
    for (const [domain, info] of Object.entries(PLATFORM_MAP)) {
      if (hostname.includes(domain)) {
        detected = info;
        break;
      }
    }

    if (detected) {
      showPlatformStatus(`${detected.icon} ${detected.name}`, true);
      analyzeBtn.disabled = false;
    } else {
      // Still allow analysis on unknown sites (generic extraction)
      showPlatformStatus('Unknown site — generic extraction', true);
      analyzeBtn.disabled = false;
    }
  } catch (err) {
    showPlatformStatus('Cannot detect platform', false);
    console.error('Platform detection error:', err);
  }
}

/**
 * Check if there are recent analysis results stored.
 */
async function checkRecentResults() {
  try {
    const data = await chrome.storage.local.get(['lastAnalysis']);
    if (data.lastAnalysis) {
      recentSection.style.display = 'flex';
    }
  } catch {
    // Silently fail
  }
}

/**
 * Update the platform badge in the UI.
 */
function showPlatformStatus(text, isActive) {
  platformName.textContent = text;
  platformDot.className = 'badge-dot' + (isActive ? ' active' : ' error');
  if (!isActive) {
    platformDot.style.animation = 'none';
  }
}

/**
 * Show a status message to the user.
 */
function showStatus(message, type = 'info') {
  statusArea.style.display = 'block';
  statusMsg.textContent = message;
  statusMsg.className = 'status-msg' + (type !== 'info' ? ` ${type}` : '');
}

/**
 * Toggle loading state on the analyze button.
 */
function setLoading(isLoading) {
  if (isLoading) {
    btnContent.style.display = 'none';
    btnLoader.style.display = 'flex';
    analyzeBtn.disabled = true;
  } else {
    btnContent.style.display = 'flex';
    btnLoader.style.display = 'none';
    analyzeBtn.disabled = false;
  }
}

// ─── Analyze Button Click ─────────────────────────────────────────────────────

analyzeBtn.addEventListener('click', async () => {
  setLoading(true);
  showStatus('Extracting code from page...', 'info');

  try {
    // Get the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      throw new Error('No active tab found.');
    }

    // Inject the content script and extract code
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content/extractor.js'],
    });

    // The content script sets the extraction result
    // Send a message to the content script to actually run extraction
    const extractionResult = await chrome.tabs.sendMessage(tab.id, {
      action: 'extractCode'
    });

    if (!extractionResult || !extractionResult.code) {
      throw new Error('No code found on this page. Make sure a code editor is visible.');
    }

    showStatus(`Found ${extractionResult.language || 'code'} — sending for analysis...`, 'info');

    // Show detected language
    if (extractionResult.language) {
      langBadge.style.display = 'inline-flex';
      detectedLang.textContent = extractionResult.language.toUpperCase();
    }

    // Send to backend via service worker
    const response = await chrome.runtime.sendMessage({
      action: 'analyze',
      payload: {
        code: extractionResult.code,
        language: extractionResult.language,
        source_platform: extractionResult.platform,
        extraction_mode: extractionResult.extractionMode,
        metadata: extractionResult.metadata || {},
      }
    });

    if (response.error) {
      throw new Error(response.error);
    }

    const analysisRecord = {
      result: response.data,
      timestamp: Date.now(),
      platform: extractionResult.platform,
      language: extractionResult.language,
      code: extractionResult.code
    };

    // Store a lightweight version for history to save storage quota
    const storageData = await chrome.storage.local.get(['history']);
    const history = storageData.history || [];
    history.push({
      id: analysisRecord.timestamp,
      timestamp: analysisRecord.timestamp,
      platform: analysisRecord.platform,
      language: analysisRecord.language,
      time_complexity: response.data.time_complexity,
      space_complexity: response.data.space_complexity
    });

    // Store both lastAnalysis and updated history
    await chrome.storage.local.set({
      lastAnalysis: analysisRecord,
      history: history
    });

    showStatus('Analysis complete! Opening results...', 'success');

    // Open results in a new tab
    const resultsUrl = chrome.runtime.getURL('results/results.html');
    await chrome.tabs.create({ url: resultsUrl });

    setLoading(false);

  } catch (err) {
    console.error('Analysis error:', err);
    showStatus(err.message || 'Analysis failed. Please try again.', 'error');
    setLoading(false);
  }
});

// ─── View Last Results & History ────────────────────────────────────────────────────────

viewResultsBtn.addEventListener('click', async () => {
  const resultsUrl = chrome.runtime.getURL('results/results.html');
  await chrome.tabs.create({ url: resultsUrl });
});

if (viewHistoryBtn) {
  viewHistoryBtn.addEventListener('click', async () => {
    const historyUrl = chrome.runtime.getURL('history/history.html');
    await chrome.tabs.create({ url: historyUrl });
  });
}

// ─── Settings Toggle ─────────────────────────────────────────────────────────

settingsBtn.addEventListener('click', () => {
  const isOpen = settingsPanel.style.display !== 'none';
  settingsPanel.style.display = isOpen ? 'none' : 'block';
});

saveSettingsBtn.addEventListener('click', async () => {
  const url = apiUrlInput.value.trim() || DEFAULT_API_URL;
  await chrome.storage.local.set({ apiUrl: url });
  settingsPanel.style.display = 'none';
  showStatus('Settings saved!', 'success');
  setTimeout(() => { statusArea.style.display = 'none'; }, 2000);
});

cancelSettingsBtn.addEventListener('click', () => {
  settingsPanel.style.display = 'none';
});
