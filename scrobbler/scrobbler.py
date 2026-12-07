import asyncio
import json
import os
import sys
import threading
import time
from pathlib import Path

import requests
from PIL import Image, ImageDraw
import pystray

CONFIG_PATH = Path.home() / ".qr8ed-scrobbler.json"
DEFAULT_SERVER = "https://qr8ed.vercel.app"
POLL_INTERVAL = 5


def load_config():
    if CONFIG_PATH.exists():
        with open(CONFIG_PATH) as f:
            return json.load(f)
    return None


def save_config(config):
    with open(CONFIG_PATH, "w") as f:
        json.dump(config, f, indent=2)


def show_config_dialog(existing=None):
    import tkinter as tk
    from tkinter import messagebox

    result = {}

    root = tk.Tk()
    root.title("qr8ed Scrobbler Setup")
    root.geometry("420x200")
    root.resizable(False, False)

    tk.Label(root, text="Server URL:").grid(row=0, column=0, padx=10, pady=(20, 5), sticky="e")
    server_var = tk.StringVar(value=existing.get("server_url", DEFAULT_SERVER) if existing else DEFAULT_SERVER)
    tk.Entry(root, textvariable=server_var, width=40).grid(row=0, column=1, padx=10, pady=(20, 5))

    tk.Label(root, text="API Key:").grid(row=1, column=0, padx=10, pady=5, sticky="e")
    key_var = tk.StringVar(value=existing.get("api_key", "") if existing else "")
    tk.Entry(root, textvariable=key_var, width=40, show="*").grid(row=1, column=1, padx=10, pady=5)

    def on_save():
        server = server_var.get().strip().rstrip("/")
        api_key = key_var.get().strip()
        if not server or not api_key:
            messagebox.showerror("Error", "Both fields are required.")
            return
        result["server_url"] = server
        result["api_key"] = api_key
        root.destroy()

    def on_cancel():
        root.destroy()

    tk.Button(root, text="Save", command=on_save, width=12).grid(row=2, column=0, padx=10, pady=20)
    tk.Button(root, text="Cancel", command=on_cancel, width=12).grid(row=2, column=1, padx=10, pady=20, sticky="w")

    root.mainloop()
    return result if result else None


async def get_now_playing():
    try:
        from winsdk.windows.media.control import (
            GlobalSystemMediaTransportControlsSessionManager,
        )

        manager = await GlobalSystemMediaTransportControlsSessionManager.request_async()
        session = manager.get_current_session()
        if not session:
            return None
        info = await session.try_get_media_properties_async()
        title = info.title
        artist = info.artist
        album = info.album_title
        if not title:
            return None
        return {
            "track": title,
            "artist": artist or "Unknown Artist",
            "album": album or None,
        }
    except Exception:
        return None


def send_scrobble(config, track_info):
    try:
        resp = requests.post(
            f"{config['server_url']}/api/scrobble",
            json=track_info,
            headers={
                "Authorization": f"Bearer {config['api_key']}",
                "Content-Type": "application/json",
            },
            timeout=10,
        )
        return resp.status_code in (200, 201)
    except Exception:
        return False


def create_icon_image():
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse([4, 4, 60, 60], fill="#1DB954")
    draw.ellipse([22, 22, 42, 42], fill="white")
    draw.ellipse([28, 28, 36, 36], fill="#1DB954")
    return img


class Scrobbler:
    def __init__(self, config):
        self.config = config
        self.last_track = None
        self.current_display = "Nothing playing"
        self.running = True

    def poll_loop(self):
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)

        while self.running:
            try:
                info = loop.run_until_complete(get_now_playing())
                if info:
                    track_key = f"{info['track']}|{info['artist']}"
                    self.current_display = f"{info['track']} - {info['artist']}"

                    if track_key != self.last_track:
                        self.last_track = track_key
                        send_scrobble(self.config, info)
                else:
                    self.current_display = "Nothing playing"
            except Exception:
                pass

            time.sleep(POLL_INTERVAL)

        loop.close()

    def configure(self, icon, item):
        new_config = show_config_dialog(self.config)
        if new_config:
            self.config = new_config
            save_config(self.config)

    def quit(self, icon, item):
        self.running = False
        icon.stop()

    def get_menu(self):
        return pystray.Menu(
            pystray.MenuItem(lambda text: self.current_display, None, enabled=False),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("Configure", self.configure),
            pystray.MenuItem("Quit", self.quit),
        )

    def run(self):
        icon = pystray.Icon(
            "qr8ed-scrobbler",
            create_icon_image(),
            "qr8ed Scrobbler",
            menu=self.get_menu(),
        )

        poll_thread = threading.Thread(target=self.poll_loop, daemon=True)
        poll_thread.start()

        icon.run()


def main():
    config = load_config()

    if not config:
        config = show_config_dialog()
        if not config:
            print("Setup cancelled.")
            sys.exit(0)
        save_config(config)

    scrobbler = Scrobbler(config)
    scrobbler.run()


if __name__ == "__main__":
    main()
