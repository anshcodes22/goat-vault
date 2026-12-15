#!/usr/bin/env bash
set -euo pipefail

DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
INSTALL_DIR="$DATA_HOME/goat-vault"
BIN_PATH="$HOME/.local/bin/goat-vault"
DESKTOP_PATH="$DATA_HOME/applications/goat-vault.desktop"

echo "Uninstalling GOAT Vault..."
rm -f "$BIN_PATH" "$DESKTOP_PATH"

if [ -d "$INSTALL_DIR/app/vault-data" ]; then
  BACKUP_DIR="$HOME/goat-vault-data-backup-$(date +%Y%m%d-%H%M%S)"
  cp -a "$INSTALL_DIR/app/vault-data" "$BACKUP_DIR"
  echo "Backed up your vault-data to: $BACKUP_DIR"
fi

rm -rf "$INSTALL_DIR"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$DATA_HOME/applications" >/dev/null 2>&1 || true
fi

echo "GOAT Vault has been uninstalled."
