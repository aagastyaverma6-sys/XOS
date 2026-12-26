#!/usr/bin/env python3
"""XOS Settings - Quick System & Dual-Kernel Control Center for XOSProto1"""
import json
from pathlib import Path
import gi
gi.require_version("Gtk", "4.0")
gi.require_version("Adw", "1")
from gi.repository import Adw, Gtk

STATE_PATH = Path("/run/xkernel/state.json")


class XOSSettings(Adw.Application):
    def __init__(self):
        super().__init__(application_id="org.xos.settings")

    def do_activate(self):
        win = Adw.ApplicationWindow(application=self, title="XOS Settings")
        win.set_default_size(640, 440)

        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        box.append(Adw.HeaderBar())

        page = Adw.PreferencesPage()
        grp = Adw.PreferencesGroup(title="XOSProto1 System & Dual-Kernel")

        info = {"xos_version": "XOSProto1", "xkernel_version": "0.1.0", "linux_release": "Arch Linux"}
        if STATE_PATH.exists():
            try:
                info.update(json.loads(STATE_PATH.read_text()))
            except Exception:
                pass

        grp.add(Adw.ActionRow(title="OS Version", subtitle=str(info.get("xos_version"))))
        grp.add(Adw.ActionRow(title="Xkernel Subsystem", subtitle=str(info.get("xkernel_version"))))
        grp.add(Adw.ActionRow(title="Host Kernel", subtitle=str(info.get("linux_release"))))
        grp.add(Adw.ActionRow(title="Desktop Environment", subtitle="PXDE (Pill X DE) — Liquid Glass"))
        grp.add(Adw.ActionRow(title="Primary Language", subtitle="X++ (xpplang)"))
        page.add(grp)

        box.append(page)
        win.set_content(box)
        win.present()


if __name__ == "__main__":
    XOSSettings().run()

