export function pauseExternalPlayer() {
  if (window.deviceConnector?.mediaControl) {
    window.deviceConnector.mediaControl("pause").catch(() => {});
  } else {
    fetch("/api/media-control", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pause" }),
    }).catch(() => {});
  }
}
