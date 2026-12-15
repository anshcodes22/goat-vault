const { spawn } = require('child_process');
const net = require('net');
const path = require('path');

const VITE_PORT = 5173;
const isWin = process.platform === 'win32';

const waitForPort = (port, host = '127.0.0.1', timeoutMs = 30000) =>
  new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      const socket = new net.Socket();
      socket.setTimeout(1000);
      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for Vite on ${host}:${port}`));
        } else {
          setTimeout(check, 300);
        }
      });
      socket.once('timeout', () => {
        socket.destroy();
        setTimeout(check, 300);
      });
      socket.connect(port, host);
    };
    check();
  });

const rootDir = path.resolve(__dirname, '..');
const viteProc = spawn(isWin ? 'npm.cmd' : 'npm', ['run', 'dev', '--prefix', 'client'], {
  cwd: rootDir,
  stdio: 'inherit'
});

let electronProc = null;

waitForPort(VITE_PORT)
  .then(() => {
    const electronBin = path.join(
      rootDir,
      'node_modules',
      '.bin',
      isWin ? 'electron.cmd' : 'electron'
    );
    electronProc = spawn(electronBin, ['.'], {
      cwd: rootDir,
      stdio: 'inherit',
      env: {
        ...process.env,
        ELECTRON_DEV_URL: `http://localhost:${VITE_PORT}`
      }
    });

    electronProc.on('exit', (code) => {
      viteProc.kill();
      process.exit(code ?? 0);
    });
  })
  .catch((err) => {
    console.error(err.message);
    viteProc.kill();
    process.exit(1);
  });

process.on('SIGINT', () => {
  if (electronProc) electronProc.kill();
  viteProc.kill();
  process.exit(0);
});
