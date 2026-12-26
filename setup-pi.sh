#!/usr/bin/env bash
set -euo pipefail

APP_NAME="CubioX"
OS_BRAND="CubioX OS"
HOSTNAME_BRAND="cubiox"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ICON_SRC="${APP_DIR}/public/cubiox-icon.svg"
ICON_DEST="/usr/share/icons/hicolor/scalable/apps/cubiox.svg"
DESKTOP_SYSTEM="/usr/share/applications/cubiox.desktop"
AUTOSTART_DIR="${HOME}/.config/autostart"
AUTOSTART_FILE="${AUTOSTART_DIR}/cubiox.desktop"
DO_REBRAND="${CUBIOX_REBRAND:-1}"

echo "=== Installing ${OS_BRAND} for Raspberry Pi (ARM64) ==="

if ! command -v apt-get >/dev/null 2>&1; then
  echo "Warning: apt-get not detected. This script targets Raspberry Pi OS / Debian ARM64."
fi

# 1. Install OS packages required for Electron, audio, brightness, Wi-Fi, Bluetooth, and Wayland/X11 sleep
if command -v apt-get >/dev/null 2>&1; then
  echo "[1/6] Installing ${OS_BRAND} system dependencies..."
  sudo apt-get update
  sudo apt-get install -y \
    curl \
    ca-certificates \
    gnupg \
    tar \
    brightnessctl \
    alsa-utils \
    pulseaudio-utils \
    rfkill \
    network-manager \
    x11-xserver-utils \
    libgtk-3-0 \
    libnss3 \
    libasound2t64 || sudo apt-get install -y libasound2 || true
  sudo apt-get install -y \
    libgbm1 \
    libdrm2 \
    libxkbcommon0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libxss1 \
    libxtst6 \
    xdg-utils \
    wlopm || true
fi

# 2. Ensure Node.js 20+ is installed
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/^v//' | cut -d. -f1)" -lt 20 ]; then
  echo "[2/6] Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
else
  echo "[2/6] Node.js $(node -v) already installed."
fi

# 3. Install npm dependencies, Electron, and build CubioX production bundle
echo "[3/6] Installing Node & Electron dependencies and building ${APP_NAME}..."
cd "${APP_DIR}"
npm install --legacy-peer-deps
npm install --legacy-peer-deps --save-dev electron
npm run build

# 4. Rebrand Raspberry Pi OS identity to CubioX OS (with safe backups)
if [[ "${DO_REBRAND}" == "1" ]] && [[ -f /etc/os-release ]]; then
  echo "[4/6] Rebranding operating system to ${OS_BRAND}..."

  # Hostname
  if command -v hostnamectl >/dev/null 2>&1; then
    sudo hostnamectl set-hostname "${HOSTNAME_BRAND}" || true
  else
    echo "${HOSTNAME_BRAND}" | sudo tee /etc/hostname >/dev/null || true
  fi
  if [[ -f /etc/hosts ]]; then
    sudo cp -n /etc/hosts /etc/hosts.cubiox.bak || true
    sudo sed -i -E "s/127\.0\.1\.1[[:space:]]+.*/127.0.1.1\t${HOSTNAME_BRAND}/" /etc/hosts || true
    grep -q "${HOSTNAME_BRAND}" /etc/hosts || echo -e "127.0.1.1\t${HOSTNAME_BRAND}" | sudo tee -a /etc/hosts >/dev/null
  fi

  # /etc/os-release branding
  OS_RELEASE_TARGET="$(readlink -f /etc/os-release 2>/dev/null || echo /etc/os-release)"
  sudo cp -n "${OS_RELEASE_TARGET}" /etc/os-release.cubiox.bak || true
  sudo sed -i \
    -e 's/^PRETTY_NAME=.*/PRETTY_NAME="CubioX OS"/' \
    -e 's/^NAME=.*/NAME="CubioX OS"/' \
    -e 's/^ID=.*/ID=cubiox/' \
    "${OS_RELEASE_TARGET}" || true

  # Console login & MOTD branding
  sudo cp -n /etc/issue /etc/issue.cubiox.bak 2>/dev/null || true
  echo "CubioX OS \\n \\l" | sudo tee /etc/issue >/dev/null || true

  sudo cp -n /etc/motd /etc/motd.cubiox.bak 2>/dev/null || true
  sudo tee /etc/motd >/dev/null <<'MOTD'

   _____       _     _       __   __   ____   _____
  / ____|     | |   (_)      \ \ / /  / __ \ / ____|
 | |    _   _ | |__  _  ___   \ V /  | |  | | (___
 | |   | | | || '_ \| |/ _ \   > <   | |  | |\___ \
 | |___| |_| || |_) | | (_) | / . \  | |__| |____) |
  \_____\__,_||_.__/|_|\___/ /_/ \_\  \____/|_____/

  Welcome to CubioX OS.
  Run `cubiox-update` to pull the latest CubioX files.

MOTD

  # Narrow passwordless sudoers rule ONLY for console poweroff/reboot controls
  CURRENT_USER="${SUDO_USER:-$USER}"
  SUDOERS_FILE="/etc/sudoers.d/cubiox-power"
  SYSTEMCTL_BIN="$(command -v systemctl || echo /bin/systemctl)"
  POWEROFF_BIN="$(command -v poweroff || echo /sbin/poweroff)"
  REBOOT_BIN="$(command -v reboot || echo /sbin/reboot)"
  sudo tee "${SUDOERS_FILE}" >/dev/null <<EOF
${CURRENT_USER} ALL=(root) NOPASSWD: ${SYSTEMCTL_BIN} poweroff, ${SYSTEMCTL_BIN} reboot, ${POWEROFF_BIN}, ${REBOOT_BIN}
EOF
  sudo chmod 440 "${SUDOERS_FILE}"
  if command -v visudo >/dev/null 2>&1; then
    sudo visudo -c -f "${SUDOERS_FILE}" >/dev/null || sudo rm -f "${SUDOERS_FILE}"
  fi

  # Replace Plymouth boot splash text label if present
  if command -v plymouth-set-default-theme >/dev/null 2>&1; then
    if [[ -d /usr/share/plymouth/themes/pix ]]; then
      sudo sed -i 's/Raspberry Pi OS/CubioX OS/g' /usr/share/plymouth/themes/pix/pix.script 2>/dev/null || true
    fi
  fi

  # Suppress kernel boot text/logo clutter in cmdline.txt on Raspberry Pi if safe
  CMDLINE="/boot/firmware/cmdline.txt"
  [[ ! -f "${CMDLINE}" ]] && CMDLINE="/boot/cmdline.txt"
  if [[ -f "${CMDLINE}" ]]; then
    sudo cp -n "${CMDLINE}" "${CMDLINE}.cubiox.bak" || true
    grep -q "logo.nologo" "${CMDLINE}" || sudo sed -i 's/$/ logo.nologo vt.global_cursor_default=0/' "${CMDLINE}" || true
  fi

  # Dark matte console background for desktop fallback
  mkdir -p "${HOME}/.config/pcmanfm/LXDE-pi"
  cat > "${HOME}/.config/pcmanfm/LXDE-pi/desktop-items-0.conf" <<'DESK'
[*]
desktop_bg=#111113
wallpaper_mode=color
show_documents=0
show_trash=0
show_mounts=0
DESK
else
  echo "[4/6] Skipping OS rebrand (CUBIOX_REBRAND=${DO_REBRAND})."
fi

# 5. Install CubioX system icon and desktop shortcut
echo "[5/6] Installing ${OS_BRAND} icon and /usr/share/applications/cubiox.desktop..."
if [ -f "${ICON_SRC}" ]; then
  sudo mkdir -p "$(dirname "${ICON_DEST}")"
  sudo cp "${ICON_SRC}" "${ICON_DEST}"
  sudo chmod 644 "${ICON_DEST}"
fi

DESKTOP_CONTENT="[Desktop Entry]
Type=Application
Name=CubioX OS
Comment=CubioX OS Full-Screen Console Launcher
Exec=${APP_DIR}/node_modules/.bin/electron --kiosk --enable-gpu-rasterization --ignore-gpu-blocklist --no-sandbox ${APP_DIR}/electron-main.js
Path=${APP_DIR}
Icon=cubiox
Terminal=false
Categories=Game;System;
StartupNotify=true
"

echo "${DESKTOP_CONTENT}" | sudo tee "${DESKTOP_SYSTEM}" >/dev/null
sudo chmod 644 "${DESKTOP_SYSTEM}"

# 6. Configure autostart so Raspberry Pi boots straight into CubioX OS
echo "[6/6] Configuring autostart at login..."
mkdir -p "${AUTOSTART_DIR}"
echo "${DESKTOP_CONTENT}" > "${AUTOSTART_FILE}"
chmod 644 "${AUTOSTART_FILE}"

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  sudo gtk-update-icon-cache -f /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi

echo ""
echo "=== ${OS_BRAND} installation complete! ==="
echo "Hostname set to: ${HOSTNAME_BRAND}"
echo "Reboot to boot straight into ${OS_BRAND}, or launch now with:"
echo "  npm run electron:pi"
