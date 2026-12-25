chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !/^https?:/.test(tab.url || "")) return;
  const params = new URLSearchParams({
    source: String(tab.id),
    site: new URL(tab.url).origin,
  });
  await chrome.windows.create({
    url: chrome.runtime.getURL("panel.html?" + params),
    type: "popup",
    width: 440,
    height: 640,
  });
});
