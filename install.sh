#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_NAME="GOAT Vault"
BIN_NAME="goat-vault"
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
INSTALL_DIR="$DATA_HOME/goat-vault"
BIN_DIR="$HOME/.local/bin"
APPS_DIR="$DATA_HOME/applications"

echo "Installing $APP_NAME..."

# Build unpacked desktop app if missing
if [ ! -x "$SCRIPT_DIR/dist-desktop/linux-unpacked/goat-vault" ]; then
  echo "Building desktop package first..."
  (cd "$SCRIPT_DIR" && npm run desktop:pack)
fi

mkdir -p "$INSTALL_DIR" "$BIN_DIR" "$APPS_DIR"

# Preserve existing vault-data inside installed app if upgrading
TMP_VAULT=""
if [ -d "$INSTALL_DIR/app/vault-data" ]; then
  TMP_VAULT="$(mktemp -d)"
  cp -a "$INSTALL_DIR/app/vault-data" "$TMP_VAULT/vault-data"
fi

rm -rf "$INSTALL_DIR/app"
cp -a "$SCRIPT_DIR/dist-desktop/linux-unpacked" "$INSTALL_DIR/app"
cp -f "$SCRIPT_DIR/client/public/logo.png" "$INSTALL_DIR/icon.png"

if [ -n "$TMP_VAULT" ] && [ -d "$TMP_VAULT/vault-data" ]; then
  cp -a "$TMP_VAULT/vault-data" "$INSTALL_DIR/app/vault-data"
  rm -rf "$TMP_VAULT"
elif [ -d "$SCRIPT_DIR/vault-data" ] && [ ! -d "$INSTALL_DIR/app/vault-data" ]; then
  cp -a "$SCRIPT_DIR/vault-data" "$INSTALL_DIR/app/vault-data"
fi

# Create CLI launcher
cat > "$BIN_DIR/$BIN_NAME" <<EOF
#!/usr/bin/env bash
exec "$INSTALL_DIR/app/goat-vault" --no-sandbox "\$@"
EOF
chmod +x "$BIN_DIR/$BIN_NAME"

# Create Desktop Application entry
cat > "$APPS_DIR/goat-vault.desktop" <<EOF
[Desktop Entry]
Name=GOAT Vault
Comment=Personal DSA Knowledge & Revision Desktop App
Exec=$BIN_DIR/$BIN_NAME %U
Icon=$INSTALL_DIR/icon.png
Terminal=false
Type=Application
Categories=Development;Education;
StartupWMClass=goat-vault
EOF
chmod +x "$APPS_DIR/goat-vault.desktop"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi

echo ""
echo "$APP_NAME installed successfully!"
echo "  Launcher : $BIN_DIR/$BIN_NAME"
echo "  Desktop  : $APPS_DIR/goat-vault.desktop"
echo "  Vault Dir: $INSTALL_DIR/app/vault-data"
echo ""
echo "You can now launch 'GOAT Vault' from your Applications menu, or run: $BIN_DIR/$BIN_NAME"
