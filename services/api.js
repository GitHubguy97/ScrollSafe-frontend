(() => {
  const API_URL = 'http://127.0.0.1:8000';

  async function checkCache(videoId) {
    try {
      const res = await fetch(`${API_URL}/api/ds-cache/${encodeURIComponent(videoId)}`);
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        throw new Error(`Cache HTTP ${res.status}`);
      }
      return await res.json();
    } catch (error) {
      console.error('[ScrollSafe] Cache API error:', error);
      return null;
    }
  }

  async function analyze(videoId, { signal } = {}) {
    const res = await fetch(`${API_URL}/api/analyze/${encodeURIComponent(videoId)}`, { signal });
    if (!res.ok) {
      throw new Error(`Analyze HTTP ${res.status}`);
    }
    return res.json();
  }

  async function deepScan(videoId) {
    const res = await fetch(`${API_URL}/api/deep-scan/${encodeURIComponent(videoId)}`);
    if (!res.ok) {
      throw new Error(`Deep scan HTTP ${res.status}`);
    }
    return res.json();
  }

  window.ScrollSafe = window.ScrollSafe || {};
  window.ScrollSafe.api = { checkCache, analyze, deepScan };
})();
