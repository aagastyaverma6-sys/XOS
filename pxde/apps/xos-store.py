#!/usr/bin/env python3
"""XOS Pacman Store - Quick Package Search & Installer for XOSProto1"""
import subprocess
import gi
gi.require_version("Gtk", "4.0")
gi.require_version("Adw", "1")
from gi.repository import Adw, Gtk


class XOSStore(Adw.Application):
    def __init__(self):
        super().__init__(application_id="org.xos.store")

    def do_activate(self):
        win = Adw.ApplicationWindow(application=self, title="XOS Pacman Store")
        win.set_default_size(720, 500)

        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=8)
        header = Adw.HeaderBar()
        self.entry = Gtk.SearchEntry(placeholder_text="Search Arch / XOS packages (pacman -Ss)...")
        self.entry.connect("activate", self.on_search)
        header.set_title_widget(self.entry)
        box.append(header)

        scroll = Gtk.ScrolledWindow(vexpand=True)
        self.listbox = Gtk.ListBox()
        scroll.set_child(self.listbox)
        box.append(scroll)

        win.set_content(box)
        win.present()

    def on_search(self, entry):
        q = entry.get_text().strip()
        if not q:
            return
        while child := self.listbox.get_first_child():
            self.listbox.remove(child)
        try:
            res = subprocess.run(["pacman", "-Ss", q], capture_output=True, text=True, timeout=8)
            lines = [l for l in res.stdout.splitlines() if l and not l.startswith(" ")]
        except Exception as exc:
            lines = [f"Error running pacman: {exc}"]
        for line in lines[:40]:
            pkg = line.split()[0].split("/")[-1]
            row = Adw.ActionRow(title=line)
            btn = Gtk.Button(label="Install")
            btn.connect("clicked", lambda _b, p=pkg: subprocess.Popen(["kitty", "-e", "sudo", "pacman", "-S", p]))
            row.add_suffix(btn)
            self.listbox.append(row)


if __name__ == "__main__":
    XOSStore().run()

