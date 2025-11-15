// ScrollSafe Background Script
// Service worker for Chrome Extension (Manifest V3)

console.log('🔄 ScrollSafe: Background service worker loaded');

// const API_URL = 'http://127.0.0.1:8000';
const API_URL = 'https://api.scroll-safe.com'

// API Proxy: Handles fetch requests from content scriptsS
// This is necessary because content scripts are subject to Private Network Access (PNA)
// restrictions and cannot directly fetch from localhost
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type !== 'API_REQUEST') {
    return false; // Not handling this message
  }

  console.log('[Background] API_REQUEST received:', message);

  const { endpoint, method = 'GET', headers = {}, body } = message;

  if (!endpoint) {
    sendResponse({ success: false, error: 'Missing endpoint' });
    return true;
  }

  const url = `${API_URL}${endpoint}`;

  // Perform the fetch request in the background worker context
  // Background workers are NOT subject to PNA restrictions
  fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const contentType = response.headers.get('content-type');
      let data;
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      console.log('[Background] API response:', { endpoint, status: response.status, data });
      sendResponse({ success: true, data, status: response.status });
    })
    .catch((error) => {
      console.error('[Background] API request failed:', endpoint, error);
      sendResponse({ success: false, error: error.message });
    });

  // Return true to indicate we'll call sendResponse asynchronously
  return true;
});