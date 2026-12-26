#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# CubioX OS — Root Downloader, Updater & Raspberry Pi OS Rebrander
# ==============================================================================

DEFAULT_CUBIOX_URL="https://cubiox.ai.studio"
CUBIOX_URL="${CUBIOX_URL:-$DEFAULT_CUBIOX_URL}"
CUBIOX_REPO="${CUBIOX_REPO:-}"
INSTALL_DIR="${CUBIOX_INSTALL_DIR:-$HOME/cubiox-os}"
ARCHIVE_TMP="/tmp/cubiox-source.tar.gz"
FORCE_REBRAND="${CUBIOX_REBRAND:-1}"

echo "=========================================="
echo "   CubioX OS Installer & Updater"
echo "=========================================="

if [[ -z "${CUBIOX_URL}" || ! "${CUBIOX_URL}" =~ ^https?://[A-Za-z0-9.:-]+(/.*)?$ ]]; then
  echo "Error: Invalid CUBIOX_URL: ${CUBIOX_URL}"
  exit 1
fi

# 1. Ensure curl and tar exist before pulling files
if command -v apt-get >/dev/null 2>&1; then
  if ! command -v curl >/dev/null 2>&1 || ! command -v tar >/dev/null 2>&1; then
    sudo apt-get update -y
    sudo apt-get install -y curl tar ca-certificates
  fi
fi

# 2. Pull the latest CubioX files into INSTALL_DIR
mkdir -p "${INSTALL_DIR}"

if [[ -n "${CUBIOX_REPO}" ]]; then
  echo "[1/3] Pulling CubioX files from Git: ${CUBIOX_REPO}"
  if command -v apt-get >/dev/null 2>&1 && ! command -v git >/dev/null 2>&1; then
    sudo apt-get install -y git
  fi
  if [[ -d "${INSTALL_DIR}/.git" ]]; then
    git -C "${INSTALL_DIR}" pull --ff-only
  else
    rm -rf "${INSTALL_DIR}"
    git clone "${CUBIOX_REPO}" "${INSTALL_DIR}"
  fi
else
  SOURCE_ARCHIVE_URL="${CUBIOX_URL%/}/cubiox-source.tar.gz"
  echo "[1/3] Downloading CubioX files from: ${SOURCE_ARCHIVE_URL}"
  curl -fsSL "${SOURCE_ARCHIVE_URL}" -o "${ARCHIVE_TMP}"

  # Guard against HTML responses
  if head -c 512 "${ARCHIVE_TMP}" | LC_ALL=C grep -qiE '<!doctype html|<html'; then
    echo "Error: ${SOURCE_ARCHIVE_URL} returned HTML instead of a .tar.gz archive."
    echo "Ensure cubiox-source.tar.gz is inside public/ and redeploy cubiox.ai.studio."
    rm -f "${ARCHIVE_TMP}"
    exit 1
  fi

  tar -xzf "${ARCHIVE_TMP}" -C "${INSTALL_DIR}"
  rm -f "${ARCHIVE_TMP}"
  echo "${CUBIOX_URL%/}" > "${INSTALL_DIR}/.cubiox-source-url"
fi

# 3. Run Raspberry Pi setup + CubioX OS rebrand
echo "[2/3] Running CubioX OS setup & rebrand..."
chmod +x "${INSTALL_DIR}/setup-pi.sh" "${INSTALL_DIR}/public/install-cubiox.sh" 2>/dev/null || true
CUBIOX_REBRAND="${FORCE_REBRAND}" bash "${INSTALL_DIR}/setup-pi.sh"

# 4. Install one-command updater: `cubiox-update`
echo "[3/3] Installing cubiox-update command..."
sudo tee /usr/local/bin/cubiox-update >/dev/null <<EOF
#!/usr/bin/env bash
set -euo pipefail
INSTALL_DIR="${INSTALL_DIR}"
if [[ -d "\${INSTALL_DIR}/.git" ]]; then
  echo "Pulling latest CubioX OS via git..."
  git -C "\${INSTALL_DIR}" pull --ff-only
  bash "\${INSTALL_DIR}/setup-pi.sh"
elif [[ -f "\${INSTALL_DIR}/.cubiox-source-url" ]]; then
  URL="\$(cat "\${INSTALL_DIR}/.cubiox-source-url")"
  echo "Pulling latest CubioX OS from \${URL}..."
  CUBIOX_URL="\${URL}" CUBIOX_INSTALL_DIR="\${INSTALL_DIR}" CUBIOX_REBRAND=1 bash "\${INSTALL_DIR}/public/install-cubiox.sh"
else
  echo "No source URL configured. Run with CUBIOX_URL=<url> bash \${INSTALL_DIR}/public/install-cubiox.sh"
  exit 1
fi
EOF
sudo chmod +x /usr/local/bin/cubiox-update

echo ""
echo "=========================================="
echo "   CubioX OS Ready!"
echo "   Folder: ${INSTALL_DIR}"
echo "   Update: cubiox-update"
echo "   Launch: cd ${INSTALL_DIR} && npm run electron:pi"
echo "=========================================="
