/**
 * Menjalankan demo laptop Pertemuan-8 sekaligus tanpa bentrok dengan Pertemuan-7:
 * 1. Backend Lokasi & Gemini AI (127.0.0.1:3002)
 * 2. Expo Web Metro Bundler (http://localhost:8082)
 */

const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const children = [];

function isPortOpen(host, port) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(1000);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
    socket.connect(port, host);
  });
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) {
      child.kill();
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

(async () => {
  const backendBusy = await isPortOpen('127.0.0.1', 3002);
  if (backendBusy) {
    console.log('[demo:laptop] Backend Pertemuan-8 sudah aktif di http://127.0.0.1:3002');
  } else {
    const backendProc = spawn(process.execPath, [path.join(__dirname, 'p8-backend-server.cjs')], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
    children.push(backendProc);
  }

  const webBusy = await isPortOpen('127.0.0.1', 8082);
  if (webBusy) {
    console.log('[demo:laptop] Expo Web Pertemuan-8 sudah aktif di http://localhost:8082');
  } else {
    const isWin = process.platform === 'win32';
    const cmd = isWin ? 'cmd.exe' : 'npx';
    const args = isWin
      ? ['/c', 'npx', 'expo', 'start', '--web', '--port', '8082']
      : ['expo', 'start', '--web', '--port', '8082'];
    const webProc = spawn(cmd, args, {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
    children.push(webProc);
  }

  console.log('\n==============================================================');
  console.log(' Demo Laptop PraktiKu Pertemuan-8 Siap:');
  console.log(' - Aplikasi Web : http://localhost:8082');
  console.log(' - Backend P8   : http://127.0.0.1:3002/health');
  console.log(' - Tekan Ctrl+C untuk menghentikan proses yang dijalankan.');
  console.log('==============================================================\n');

  if (!children.length) {
    console.log('[demo:laptop] Kedua layanan sudah berjalan di background.');
  }
})();
