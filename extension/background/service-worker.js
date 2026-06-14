/**
 * CodeLens.ai — Background Service Worker
 * Handles extension messaging lifecycle, background HTTP requests to the FastAPI backend,
 * and result storage orchestration.
 */

const DEFAULT_API_URL = 'http://localhost:8000';

// Listen for message events from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyze') {
    handleAnalysisRequest(request.payload)
      .then(data => sendResponse({ data }))
      .catch(error => {
        console.error('Background analysis error:', error);
        sendResponse({ error: error.message || 'Unknown network error occurred.' });
      });
    return true; // Keeps the message port open for async response
  }
});

/**
 * Sends a POST /api/analyze request to the FastAPI backend.
 * Fetches the backend URL from storage if configured.
 */
async function handleAnalysisRequest(payload) {
  // 1. Resolve API URL from extension storage
  let apiUrl = DEFAULT_API_URL;
  try {
    const stored = await chrome.storage.local.get(['apiUrl']);
    if (stored.apiUrl) {
      apiUrl = stored.apiUrl.replace(/\/$/, ''); // strip trailing slash
    }
  } catch (e) {
    console.warn('Failed to fetch API URL from storage, using default:', e);
  }

  const endpoint = `${apiUrl}/api/analyze`;

  // 2. Perform Fetch Request
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errDetail = '';
      try {
        const errorData = await response.json();
        errDetail = errorData.detail || errorData.message || '';
      } catch {
        // Fallback if not JSON
        errDetail = await response.text();
      }
      throw new Error(errDetail || `Server returned error status ${response.status}`);
    }

    const data = await response.json();
    return data;

  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Request timed out. Please check if your FastAPI backend is running and responsive.');
    }
    if (error.message.includes('Failed to fetch')) {
      throw new Error(`Could not connect to backend at ${apiUrl}. Make sure the server is running and accessible.`);
    }
    throw error;
  }
}
