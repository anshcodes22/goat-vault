@echo off
setlocal

set "APP_NAME=GOAT Vault"
set "INSTALL_DIR=%LOCALAPPDATA%\Programs\GOAT Vault"
set "START_MENU_LINK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\GOAT Vault.lnk"
set "DESKTOP_LINK=%USERPROFILE%\Desktop\GOAT Vault.lnk"

echo Uninstalling %APP_NAME%...

if exist "%START_MENU_LINK%" del /F /Q "%START_MENU_LINK%"
if exist "%DESKTOP_LINK%" del /F /Q "%DESKTOP_LINK%"

if exist "%INSTALL_DIR%\vault-data" (
    set "BACKUP_DIR=%USERPROFILE%\goat-vault-data-backup"
    if not exist "%BACKUP_DIR%" mkdir "%BACKUP_DIR%" >nul 2>&1
    xcopy /E /I /Y /Q "%INSTALL_DIR%\vault-data" "%BACKUP_DIR%" >nul
    echo Backed up your vault-data to: %BACKUP_DIR%
)

if exist "%INSTALL_DIR%" rmdir /S /Q "%INSTALL_DIR%"

echo %APP_NAME% uninstalled.
pause
