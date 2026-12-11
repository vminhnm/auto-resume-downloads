const DEFAULTS = { enabled: true, maxRetries: 10, delaySec: 5, restartIfCannotResume: false };
const ids = Object.keys(DEFAULTS);

chrome.storage.sync.get(DEFAULTS).then((s) => {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el.type === "checkbox") el.checked = s[id];
    else el.value = s[id];
  }
});

for (const id of ids) {
  document.getElementById(id).addEventListener("change", (e) => {
    const el = e.target;
    const value = el.type === "checkbox" ? el.checked : Math.max(1, Number(el.value) || DEFAULTS[id]);
    chrome.storage.sync.set({ [id]: value });
  });
}
