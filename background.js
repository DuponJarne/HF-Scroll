// Open the side panel automatically when clicking the extension icon
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error('EyeScroll sidePanel error:', err));
