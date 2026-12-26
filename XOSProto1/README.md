# XOSProto1

**XOS** (64-bit `x86_64`) — Prototype 1 (`XOSProto1`), built per [Plan.md](../Plan.md).

## Architecture (Dual-Kernel Hybrid)
- **Linux Kernel (Arch-based)**: Hardware drivers, `pacman` package manager, Wayland/DRM/Mesa GPU stack for real Liquid Glass, and Desktop Environment compatibility.
- **Xkernel (`xkernel/`)**: Main OS coordinator & microkernel subsystem (IPC, X++ execution broker, system state telemetry, and standalone 64-bit `x86_64` core).
- **PXDE (`pxde/`)**: *Pill X DE* — Minimalist 6-pill desktop environment with real customizable Liquid Glass:
  1. **Top Pill** (Center): macOS-style menu bar that expands on hover.
  2. **Bottom Pill** (Center): Floating Liquid Glass dock.
  3. **Top-Left Pill**: System Pulse & Xkernel Monitor.
  4. **Top-Right Pill**: Control & Quick-Cast Pill (Wi-Fi/audio/brightness + live Liquid Glass sliders).
  5. **Bottom-Left Pill**: X++ (`xpplang`) Live Scratchpad & Command Pill.
  6. **Bottom-Right Pill**: Workspace & Notification Pill (DE switcher + alerts/media).
- **X++ (`xpplang`)**: First-class system language out of the box (`https://xpplang.vercel.app`).

## Directory Layout
- `archiso/` — Arch Linux `mkarchiso` profile (`packages.x86_64`, `pacman.conf`, `profiledef.sh`, `airootfs/`).
- `xkernel/` — `Xkernel` 64-bit core (`core/`) + Linux co-kernel daemon/IPC bridge (`daemon/`).
- `pxde/` — Pill X DE compositor config + 6-pill Liquid Glass shell (`shell/`) + customization engine.
- `scripts/` — ISO build script (`build-iso.sh`) and VirtualBox VM setup (`setup-vbox.ps1`).

