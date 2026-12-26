#!/usr/bin/env bash
# Builds XOSProto1-x86_64.iso using Arch Linux's mkarchiso
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK_DIR="/tmp/xosproto1-work"
OUT_DIR="$ROOT_DIR/out"
PROFILE_BUILD="/tmp/xosproto1-profile"

if ! command -v mkarchiso >/dev/null 2>&1; then
    echo "Error: mkarchiso not found. Run this on Arch Linux (with archiso installed: sudo pacman -S archiso)."
    exit 1
fi

rm -rf "$PROFILE_BUILD" "$WORK_DIR"
mkdir -p "$PROFILE_BUILD" "$OUT_DIR"

# Start from releng's working airootfs (mkinitcpio archiso hooks, autologin, zsh, pacman-init)
if [ -d "/usr/share/archiso/configs/releng/airootfs" ]; then
    cp -a "/usr/share/archiso/configs/releng/airootfs" "$PROFILE_BUILD/airootfs"
fi

# Overlay XOSProto1 profile & custom airootfs
cp -rf "$ROOT_DIR/archiso/"* "$PROFILE_BUILD/"

# Ensure standard archiso bootloader configs (grub, syslinux, efiboot) are present
for bdir in grub syslinux efiboot; do
    if [ ! -d "$PROFILE_BUILD/$bdir" ] && [ -d "/usr/share/archiso/configs/releng/$bdir" ]; then
        cp -r "/usr/share/archiso/configs/releng/$bdir" "$PROFILE_BUILD/$bdir"
    fi
done

# Brand GRUB and Syslinux menu entries for XOSProto1
if [ -f "$PROFILE_BUILD/grub/grub.cfg" ]; then
    sed -i 's/Arch Linux install medium/XOSProto1 (Arch + Xkernel + PXDE)/g' "$PROFILE_BUILD/grub/grub.cfg"
fi
if [ -d "$PROFILE_BUILD/syslinux" ]; then
    sed -i 's/Arch Linux install medium/XOSProto1 (Arch + Xkernel + PXDE)/g' "$PROFILE_BUILD/syslinux/"*.cfg
    sed -i 's/MENU TITLE Arch Linux/MENU TITLE XOSProto1 (Arch + Xkernel + PXDE)/g' "$PROFILE_BUILD/syslinux/"*.cfg
fi

# Build xkerneld and install into airootfs
make -C "$ROOT_DIR/xkernel/daemon"
install -Dm755 "$ROOT_DIR/xkernel/daemon/xkerneld" "$PROFILE_BUILD/airootfs/usr/local/bin/xkerneld"

# Install Xkernel UEFI core
if [ -f "$ROOT_DIR/xkernel/core/XKERNEL.EFI" ]; then
    install -Dm644 "$ROOT_DIR/xkernel/core/XKERNEL.EFI" "$PROFILE_BUILD/airootfs/boot/EFI/XOS/XKERNEL.EFI"
fi

# Install PXDE (Pill X DE), Logo & Quick System Apps
install -Dm755 "$ROOT_DIR/pxde/pxde-session" "$PROFILE_BUILD/airootfs/usr/local/bin/pxde-session"
install -Dm755 "$ROOT_DIR/pxde/shell/pxde_shell.py" "$PROFILE_BUILD/airootfs/usr/local/bin/pxde-shell"
mkdir -p "$PROFILE_BUILD/airootfs/usr/local/bin/ui" "$PROFILE_BUILD/airootfs/usr/local/assets"
cp -r "$ROOT_DIR/pxde/shell/ui/"* "$PROFILE_BUILD/airootfs/usr/local/bin/ui/"
install -Dm644 "$ROOT_DIR/pxde/assets/xos-logo.svg" "$PROFILE_BUILD/airootfs/usr/local/assets/xos-logo.svg"
install -Dm755 "$ROOT_DIR/pxde/apps/xos-files.py" "$PROFILE_BUILD/airootfs/usr/local/bin/xos-files"
install -Dm755 "$ROOT_DIR/pxde/apps/xos-store.py" "$PROFILE_BUILD/airootfs/usr/local/bin/xos-store"
install -Dm755 "$ROOT_DIR/pxde/apps/xos-settings.py" "$PROFILE_BUILD/airootfs/usr/local/bin/xos-settings"
install -Dm644 "$ROOT_DIR/pxde/hypr/hyprland.conf" "$PROFILE_BUILD/airootfs/etc/pxde/hypr/hyprland.conf"
install -Dm644 "$ROOT_DIR/pxde/config/glass.json" "$PROFILE_BUILD/airootfs/etc/pxde/config/glass.json"

# Install Zsh Arch-style Installer & X++ bootstrap
install -Dm755 "$ROOT_DIR/installer/xosinstall" "$PROFILE_BUILD/airootfs/usr/local/bin/xosinstall"
install -Dm755 "$ROOT_DIR/xpp/xpp-install-bootstrap" "$PROFILE_BUILD/airootfs/usr/local/bin/xpp-install-bootstrap"

# Enable xkerneld & NetworkManager in airootfs
mkdir -p "$PROFILE_BUILD/airootfs/etc/systemd/system/multi-user.target.wants"
ln -sf /etc/systemd/system/xkerneld.service "$PROFILE_BUILD/airootfs/etc/systemd/system/multi-user.target.wants/xkerneld.service"
ln -sf /usr/lib/systemd/system/NetworkManager.service "$PROFILE_BUILD/airootfs/etc/systemd/system/multi-user.target.wants/NetworkManager.service"

echo "Building XOSProto1 ISO..."
if [ "$(id -u)" -eq 0 ]; then
    mkarchiso -v -w "$WORK_DIR" -o "$OUT_DIR" "$PROFILE_BUILD"
else
    sudo mkarchiso -v -w "$WORK_DIR" -o "$OUT_DIR" "$PROFILE_BUILD"
fi
echo "Done! ISO output in: $OUT_DIR"

