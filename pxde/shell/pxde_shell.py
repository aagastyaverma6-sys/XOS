#!/usr/bin/env python3
"""
PXDE (Pill X DE) Shell Host for XOSProto1
Renders the 6-pill Liquid Glass UI over Wayland (gtk4-layer-shell + WebKitGTK 6.0)
with live bridge to Xkernel (/run/xkernel/state.json & xkernel.sock) and X++ (xpp).
"""

import json
import os
import subprocess
import sys
import threading
from pathlib import Path

import gi

gi.require_version("Gtk", "4.0")
gi.require_version("Gdk", "4.0")
gi.require_version("WebKit", "6.0")

from gi.repository import Gdk, GLib, Gtk, WebKit

try:
    gi.require_version("Gtk4LayerShell", "1.0")
    from gi.repository import Gtk4LayerShell as LayerShell
    HAS_LAYER_SHELL = True
except (ValueError, ImportError):
    HAS_LAYER_SHELL = False

UI_PATH = Path(__file__).resolve().parent / "ui" / "index.html"
XKERNEL_STATE = Path("/run/xkernel/state.json")
GLASS_CFG_USER = Path.home() / ".config" / "pxde" / "glass.json"
GLASS_CFG_DEFAULT = Path(__file__).resolve().parent.parent / "config" / "glass.json"


def load_glass_config() -> dict:
    for path in (GLASS_CFG_USER, GLASS_CFG_DEFAULT):
        if path.exists():
            try:
                return json.loads(path.read_text(encoding="utf-8"))
            except Exception:
                pass
    return {}


def save_glass_config(cfg: dict) -> None:
    GLASS_CFG_USER.parent.mkdir(parents=True, exist_ok=True)
    GLASS_CFG_USER.write_text(json.dumps(cfg, indent=2), encoding="utf-8")


class PXDEShell(Gtk.Application):
    def __init__(self):
        super().__init__(application_id="org.xos.pxde.shell")
        self.webview = None

    def do_activate(self):
        win = Gtk.ApplicationWindow(application=self)
        win.set_title("PXDE - Pill X DE (XOSProto1)")

        if HAS_LAYER_SHELL:
            LayerShell.init_for_window(win)
            LayerShell.set_namespace(win, "pxde-shell")
            LayerShell.set_layer(win, LayerShell.Layer.OVERLAY)
            for edge in (
                LayerShell.Edge.TOP,
                LayerShell.Edge.BOTTOM,
                LayerShell.Edge.LEFT,
                LayerShell.Edge.RIGHT,
            ):
                LayerShell.set_anchor(win, edge, True)
            LayerShell.set_keyboard_mode(win, LayerShell.KeyboardMode.ON_DEMAND)
        else:
            win.set_default_size(1440, 900)

        # Transparent window background for real compositor Liquid Glass
        css_provider = Gtk.CssProvider()
        css_provider.load_from_data(b"window, webview { background: transparent; }")
        Gtk.StyleContext.add_provider_for_display(
            Gdk.Display.get_default(),
            css_provider,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION,
        )

        ucm = WebKit.UserContentManager()
        ucm.register_script_message_handler("pxde")
        ucm.connect("script-message-received::pxde", self.on_js_message)

        self.webview = WebKit.WebView(user_content_manager=ucm)
        rgba = Gdk.RGBA()
        rgba.parse("rgba(0,0,0,0)")
        self.webview.set_background_color(rgba)
        self.webview.load_uri(UI_PATH.as_uri())

        win.set_child(self.webview)
        win.present()

        GLib.timeout_add(1000, self.push_telemetry)

    def push_telemetry(self) -> bool:
        if not self.webview:
            return True
        state = {"xos_version": "XOSProto1", "dual_kernel_active": True}
        if XKERNEL_STATE.exists():
            try:
                state = json.loads(XKERNEL_STATE.read_text(encoding="utf-8"))
            except Exception:
                pass
        payload = json.dumps({"state": state, "glass": load_glass_config()})
        self.webview.evaluate_javascript(
            f"window.__pxdeUpdate && window.__pxdeUpdate({payload});",
            -1, None, None, None, None,
        )
        return True

    def on_js_message(self, _manager, result):
        try:
            msg = json.loads(result.to_string())
        except Exception:
            return

        action = msg.get("action")
        if action == "save_glass":
            save_glass_config(msg.get("config", {}))
        elif action == "launch":
            cmd = msg.get("cmd", "")
            if cmd:
                subprocess.Popen(cmd, shell=True, start_new_session=True)
        elif action == "run_xpp":
            code = msg.get("code", "")
            threading.Thread(target=self._exec_xpp, args=(code,), daemon=True).start()

    def _exec_xpp(self, code: str):
        tmp = Path("/tmp/pxde_scratch.xpp")
        tmp.write_text(code, encoding="utf-8")
        try:
            proc = subprocess.run(
                ["xpp", str(tmp)],
                capture_output=True, text=True, timeout=10
            )
            out = proc.stdout + proc.stderr
        except FileNotFoundError:
            out = "[X++ runtime 'xpp' not found in PATH yet]"
        except Exception as exc:
            out = f"[Error: {exc}]"
        GLib.idle_add(
            self.webview.evaluate_javascript,
            f"window.__pxdeXppOutput && window.__pxdeXppOutput({json.dumps(out)});",
            -1, None, None, None, None,
        )


if __name__ == "__main__":
    app = PXDEShell()
    sys.exit(app.run(sys.argv))

