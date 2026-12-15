@echo off
setlocal enabledelayedexpansion

set "SCRIPT_DIR=%~dp0"
if "%SCRIPT_DIR:~-1%"=="\" set "SCRIPT_DIR=%SCRIPT_DIR:~0,-1%"

set "APP_NAME=GOAT Vault"
set "INSTALL_DIR=%LOCALAPPDATA%\Programs\GOAT Vault"
set "START_MENU_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs"
set "DESKTOP_DIR=%USERPROFILE%\Desktop"

echo Installing %APP_NAME% for Windows...

set "SRC_APP="
if exist "%SCRIPT_DIR%\dist-desktop\win-unpacked\goat-vault.exe" (
    set "SRC_APP=%SCRIPT_DIR%\dist-desktop\win-unpacked"
) else if exist "%SCRIPT_DIR%\win-unpacked\goat-vault.exe" (
    set "SRC_APP=%SCRIPT_DIR%\win-unpacked"
)

if "%SRC_APP%"=="" (
    if exist "%SCRIPT_DIR%\package.json" (
        echo Building Windows package first...
        pushd "%SCRIPT_DIR%"
        call npm run desktop:build:win
        popd
        if exist "%SCRIPT_DIR%\dist-desktop\win-unpacked\goat-vault.exe" (
            set "SRC_APP=%SCRIPT_DIR%\dist-desktop\win-unpacked"
        )
    )
)

if "%SRC_APP%"=="" (
    echo ERROR: Could not find win-unpacked\goat-vault.exe.
    echo Run "npm run desktop:build:win" first or place win-unpacked next to install.bat.
    pause
    exit /b 1
)

rem Preserve existing vault-data during upgrades
set "TMP_VAULT="
if exist "%INSTALL_DIR%\vault-data" (
    set "TMP_VAULT=%TEMP%\goat-vault-upgrade-%RANDOM%"
    mkdir "%TMP_VAULT%" >nul 2>&1
    xcopy /E /I /Y /Q "%INSTALL_DIR%\vault-data" "%TMP_VAULT%\vault-data" >nul
)

if exist "%INSTALL_DIR%" rmdir /S /Q "%INSTALL_DIR%"
mkdir "%INSTALL_DIR%" >nul 2>&1
xcopy /E /I /Y /Q "%SRC_APP%" "%INSTALL_DIR%" >nul

if not "%TMP_VAULT%"=="" (
    if exist "%TMP_VAULT%\vault-data" (
        xcopy /E /I /Y /Q "%TMP_VAULT%\vault-data" "%INSTALL_DIR%\vault-data" >nul
        rmdir /S /Q "%TMP_VAULT%"
    )
) else if exist "%SCRIPT_DIR%\vault-data" (
    xcopy /E /I /Y /Q "%SCRIPT_DIR%\vault-data" "%INSTALL_DIR%\vault-data" >nul
)

rem Create Start Menu and Desktop shortcuts via PowerShell
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$target = '%INSTALL_DIR%\goat-vault.exe'; " ^
  "$s1 = $ws.CreateShortcut('%START_MENU_DIR%\GOAT Vault.lnk'); $s1.TargetPath = $target; $s1.WorkingDirectory = '%INSTALL_DIR%'; $s1.IconLocation = $target; $s1.Save(); " ^
  "$s2 = $ws.CreateShortcut('%DESKTOP_DIR%\GOAT Vault.lnk'); $s2.TargetPath = $target; $s2.WorkingDirectory = '%INSTALL_DIR%'; $s2.IconLocation = $target; $s2.Save();"

echo.
echo %APP_NAME% installed successfully!
echo   App Folder : %INSTALL_DIR%
echo   Vault Data : %INSTALL_DIR%\vault-data
echo   Shortcuts  : Start Menu and Desktop
echo.
pause
