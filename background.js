const DEFAULTS = {
  enabled: true,
  maxRetries: 10,          // attempts per download
  delaySec: 5,             // base delay, doubles each attempt (max 5 min)
  restartIfCannotResume: false // start a fresh download if resume isn't possible
};

const SWEEP_ALARM = "sweep";

const getSettings = () => chrome.storage.sync.get(DEFAULTS);

async function getRetries() {
  const { retries = {} } = await chrome.storage.session.get("retries");
  return retries;
}
const setRetries = (retries) => chrome.storage.session.set({ retries });

async function clearRetry(id) {
  const r = await getRetries();
  if (id in r) {
    delete r[id];
    await setRetries(r);
  }
}

async function attemptResume(id) {
  const s = await getSettings();
  if (!s.enabled) return;

  const [item] = await chrome.downloads.search({ id });
  if (!item || item.state !== "interrupted") return;
  if (item.error === "USER_CANCELED") return; // user cancelled on purpose

  const retries = await getRetries();
  const count = retries[id] || 0;
  if (count >= s.maxRetries) {
    console.warn(`Download ${id}: gave up after ${count} retries (${item.error})`);
    return;
  }
  retries[id] = count + 1;
  await setRetries(retries);

  try {
    if (item.canResume) {
      await chrome.downloads.resume(id);
      console.log(`Download ${id}: resume attempt ${count + 1}`);
    } else if (s.restartIfCannotResume) {
      await chrome.downloads.download({ url: item.finalUrl || item.url });
      console.log(`Download ${id}: restarted from scratch`);
    }
  } catch (err) {
    console.warn(`Download ${id}: resume failed`, err);
  }
}

async function scheduleResume(id) {
  const s = await getSettings();
  if (!s.enabled) return;
  const retries = await getRetries();
  const count = retries[id] || 0;
  const delaySec = Math.min(s.delaySec * 2 ** count, 300);

  if (delaySec < 25) {
    setTimeout(() => attemptResume(id), delaySec * 1000);
  } else {
    chrome.alarms.create(`retry:${id}`, { delayInMinutes: delaySec / 60 });
  }
}

chrome.downloads.onChanged.addListener((delta) => {
  if (delta.state?.current === "interrupted") {
    scheduleResume(delta.id);
  } else if (delta.state?.current === "complete") {
    clearRetry(delta.id);
  } else if (delta.bytesReceived) {
    // Download is making progress again, so reset its retry budget
    clearRetry(delta.id);
  }
});

// Safety net: periodically look for any interrupted downloads
async function sweep() {
  const s = await getSettings();
  if (!s.enabled) return;
  const items = await chrome.downloads.search({ state: "interrupted" });
  for (const item of items) {
    if (item.error !== "USER_CANCELED") attemptResume(item.id);
  }
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === SWEEP_ALARM) sweep();
  else if (alarm.name.startsWith("retry:")) attemptResume(Number(alarm.name.slice(6)));
});

function init() {
  chrome.alarms.create(SWEEP_ALARM, { periodInMinutes: 1 });
}
chrome.runtime.onInstalled.addListener(init);
chrome.runtime.onStartup.addListener(() => { init(); sweep(); });
