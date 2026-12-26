#!/usr/bin/env bash
# shellcheck disable=SC2034

iso_name="XOSProto1"
iso_label="XOS_PROTO1"
iso_publisher="XOS Project (Aagastya Verma)"
iso_application="XOSProto1 Live/Installable 64-bit OS (Arch + Xkernel + PXDE)"
iso_version="Proto1"
install_dir="xos"
buildmodes=('iso')
bootmodes=('bios.syslinux' 'uefi.grub')
arch="x86_64"
pacman_conf="pacman.conf"
airootfs_image_type="squashfs"
airootfs_image_tool_options=('-comp' 'xz' '-Xbcj' 'x86' '-b' '1M' '-Xdict-size' '1M')
bootstrap_tarball_compression=('zstd' '-c' '-T0' '--auto-threads=logical' '--long' '-19')
file_permissions=(
  ["/etc/shadow"]="0:0:400"
  ["/root"]="0:0:750"
  ["/root/.automated_script.sh"]="0:0:755"
  ["/usr/local/bin/xkerneld"]="0:0:755"
  ["/usr/local/bin/pxde-shell"]="0:0:755"
  ["/usr/local/bin/pxde-session"]="0:0:755"
  ["/usr/local/bin/xpp-install-bootstrap"]="0:0:755"
  ["/usr/local/bin/xosinstall"]="0:0:755"
  ["/usr/local/bin/xos-files"]="0:0:755"
  ["/usr/local/bin/xos-store"]="0:0:755"
  ["/usr/local/bin/xos-settings"]="0:0:755"
)

