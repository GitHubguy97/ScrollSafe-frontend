(() => {
  function start() {
    console.log('ScrollSafe Modular: content script loaded');
    const pipeline = window.ScrollSafe.createPipeline({ adapters: window.ScrollSafe.adapters });
    const events = window.ScrollSafe.createEventBridge(() => pipeline.detect());
    events.start();
  }

  start();
})();
