#!/usr/bin/env python3
"""XOS Files - Quick GTK4/Libadwaita File Manager for PXDE"""
import os
from pathlib import Path
import gi
gi.require_version("Gtk", "4.0")
gi.require_version("Adw", "1")
from gi.repository import Adw, Gtk


class XOSFiles(Adw.Application):
    def __init__(self):
        super().__init__(application_id="org.xos.files")
        self.cwd = Path.home()

    def do_activate(self):
        win = Adw.ApplicationWindow(application=self, title="XOS Files")
        win.set_default_size(760, 480)

        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        header = Adw.HeaderBar()
        self.path_label = Gtk.Label(label=str(self.cwd))
        header.set_title_widget(self.path_label)
        up_btn = Gtk.Button(label="Up")
        up_btn.connect("clicked", lambda *_: self.load_dir(self.cwd.parent))
        header.pack_start(up_btn)
        box.append(header)

        scroll = Gtk.ScrolledWindow(vexpand=True)
        self.listbox = Gtk.ListBox()
        self.listbox.connect("row-activated", self.on_row)
        scroll.set_child(self.listbox)
        box.append(scroll)

        win.set_content(box)
        self.load_dir(self.cwd)
        win.present()

    def load_dir(self, path: Path):
        self.cwd = path
        self.path_label.set_text(str(path))
        while child := self.listbox.get_first_child():
            self.listbox.remove(child)
        try:
            entries = sorted(path.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower()))
        except PermissionError:
            entries = []
        for entry in entries:
            row = Adw.ActionRow(title=entry.name, subtitle="Folder" if entry.is_dir() else "File")
            row._path = entry
            self.listbox.append(row)

    def on_row(self, _lb, row):
        p = getattr(row, "_path", None)
        if p and p.is_dir():
            self.load_dir(p)


if __name__ == "__main__":
    XOSFiles().run()

