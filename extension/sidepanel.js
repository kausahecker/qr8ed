const iframe = document.getElementById("app");
const loading = document.getElementById("loading");

iframe.addEventListener("load", () => {
  loading.classList.add("hidden");
  setTimeout(() => loading.remove(), 300);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "NOW_PLAYING") {
    iframe.contentWindow?.postMessage(
      { type: "EXTENSION_NOW_PLAYING", data: msg.data },
      "https://qr8ed.vercel.app"
    );
  }
});
