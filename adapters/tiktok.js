(() => {
  const PLATFORM_ID = 'tiktok';

  function match() {
    return location.hostname.includes('tiktok.com');
  }

  function detectCandidate() {
    return null;
  }

  window.ScrollSafe = window.ScrollSafe || {};
  window.ScrollSafe.adapters = window.ScrollSafe.adapters || [];
  window.ScrollSafe.adapters.push({
    id: PLATFORM_ID,
    match,
    detectCandidate
  });
})();
