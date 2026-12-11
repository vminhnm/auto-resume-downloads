# Auto Resume Downloads

A Microsoft Edge extension (Manifest V3) that automatically resumes downloads when they stop or fail with an error.

## Features

- Automatically resumes interrupted downloads (network drops, server errors, etc.)
- Exponential backoff: the delay doubles after each failed attempt (max 5 minutes)
- Retry counter resets whenever a download makes progress, so a flaky connection won't use up your retries over a long download
- Picks up interrupted downloads after Edge restarts, plus a background check every minute
- Never resumes downloads you cancelled yourself
- Optional fallback to restart a download from scratch if it can't be resumed

## Installation

1. Download and unzip the project folder.
2. Open `edge://extensions` in Edge.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the `auto-resume-downloads` folder.

To update after changing the code, click the reload icon on the extension in `edge://extensions`.

## Settings

Click the extension icon to open the popup.

| Setting | Default | Description |
| --- | --- | --- |
| Enabled | On | Turn auto-resume on or off. |
| Max retries | 10 | Failed attempts in a row before giving up on a download. |
| Retry delay (sec) | 5 | Base delay before the first retry. Doubles after each failed attempt, up to 5 minutes. |
| Restart if can't resume | Off | If a download can't be resumed, start a new download from the same URL. |

### About "Restart if can't resume"

Some downloads can't be resumed (the server doesn't support partial downloads, or the link expired). When this option is on, the extension starts a fresh download from 0% instead of skipping it.

- Progress on the old download is lost.
- The old partial file stays in your list, and the new file may get a "(1)" suffix.
- Dead links (403/404) will keep restarting until the retry limit is reached.

## How it works

1. The extension listens for download state changes via `chrome.downloads.onChanged`.
2. When a download becomes `interrupted`, it schedules a resume after the backoff delay (`setTimeout` for short delays, `chrome.alarms` for longer ones).
3. `chrome.downloads.resume()` is called if Edge reports the download as resumable.
4. A periodic alarm (every minute) and a startup check catch anything missed, for example if the service worker was asleep.
5. Retry counts are kept in `chrome.storage.session` and cleared when the download completes or receives new data.

## Permissions

- `downloads`: to detect and resume downloads
- `storage`: to save your settings and retry counts
- `alarms`: to schedule retries and the periodic check

The extension does not read page content or send any data anywhere.

## Limitations

- It can only resume downloads that Edge allows resuming.
- Expired or forbidden links will fail until the retry limit is reached.
- Downloads you cancelled manually are not resumed.

## Files

- `manifest.json`: extension configuration
- `background.js`: service worker with the resume logic
- `popup.html` / `popup.js`: settings UI
