(() => {
  const API_URL = 'http://127.0.0.1:8000';

  async function jsonFetch(url, { signal, headers, method = 'GET', body } = {}) {
    const res = await fetch(url, {
      method,
      headers,
      body,
      signal,
    });
    if (!res.ok) {
      throw new Error(`${method} ${url} failed with ${res.status}`);
    }
    return res.json();
  }

  async function checkCache(videoId, platform) {
    try {
      let url = `${API_URL}/api/ds-cache/${encodeURIComponent(videoId)}`;
      if (platform) {
        url += `?platform=${encodeURIComponent(platform)}`;
      }
      const res = await fetch(url);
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

  async function analyze(payload, { signal } = {}) {
    return jsonFetch(`${API_URL}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
  }

  async function startDeepScan(payload) {
    return jsonFetch(`${API_URL}/api/deep-scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  async function pollDeepScan(jobId, { signal } = {}) {
    return jsonFetch(`${API_URL}/api/deep-scan/${encodeURIComponent(jobId)}`, { signal });
  }

  window.ScrollSafe = window.ScrollSafe || {};
  window.ScrollSafe.api = { checkCache, analyze, startDeepScan, pollDeepScan };
})();
