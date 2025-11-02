(() => {
  const PLATFORM_ID = 'instagram';

  function match() {
    return location.hostname.includes('instagram.com');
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
