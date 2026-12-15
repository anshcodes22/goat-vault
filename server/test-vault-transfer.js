const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const os = require('os');
const axios = require('axios');
const { startServer } = require('./index');

async function runVaultTransferTests() {
  console.log('🧪 Starting Vault Disk Storage & Device Transfer Verification...\n');

  const tmpRoot = await fsp.mkdtemp(path.join(os.tmpdir(), 'dsa-vault-transfer-test-'));
  const deviceADir = path.join(tmpRoot, 'device-a', 'vault-data');
  const deviceBDir = path.join(tmpRoot, 'device-b', 'vault-data');
  const shiftedParentDir = path.join(tmpRoot, 'shifted-usb-drive');
  const shiftedVaultDir = path.join(shiftedParentDir, 'vault-data');

  let srv = null;

  try {
    const started = await startServer({
      port: 0,
      host: '127.0.0.1',
      dataDir: deviceADir,
      isPortable: true
    });
    srv = started.server;
    const baseUrl = `http://127.0.0.1:${started.port}/api`;

    // 1. Create problem + trick on Device A
    const probRes = await axios.post(`${baseUrl}/problems`, {
      title: 'Binary Search Lower Bound',
      problemNumber: 'BS1',
      platform: 'TakeUForward',
      difficulty: 'Easy',
      topics: ['Binary Search', 'Arrays'],
      customTags: ['PortableTag'],
      approaches: [
        {
          name: 'Optimal',
          explanation: 'Standard lower bound >= target',
          code: 'int lb = lower_bound(a.begin(), a.end(), x) - a.begin();',
          language: 'C++',
          timeComplexity: 'O(log N)',
          spaceComplexity: 'O(1)'
        }
      ]
    });
    const createdProbId = probRes.data.problem._id;

    await axios.post(`${baseUrl}/tricks`, {
      title: 'Fast Bitmask Iteration',
      description: 'Iterate all submasks of mask m',
      code: 'for (int s = m; s; s = (s - 1) & m) {}',
      language: 'C++',
      tags: ['Bit Manipulation']
    });

    // Verify files exist on disk in deviceADir
    const diskProbFile = path.join(deviceADir, 'problems', `${createdProbId}.json`);
    if (!fs.existsSync(diskProbFile)) {
      throw new Error(`Expected problem JSON file on disk at ${diskProbFile}`);
    }
    console.log('✅ 1. Disk storage writes individual atomic JSON files to vault-data/problems/ & tricks/.');

    // 2. Check /api/vault/info
    const infoRes = await axios.get(`${baseUrl}/vault/info`);
    if (infoRes.data.counts.problems !== 1 || infoRes.data.counts.tricks !== 1) {
      throw new Error('Unexpected vault info counts on Device A');
    }
    console.log('✅ 2. Vault info reports exact counts and disk usage:', infoRes.data.counts);

    // 3. Export portable bundle
    const exportRes = await axios.get(`${baseUrl}/vault/export`);
    const bundle = exportRes.data.bundle;
    if (bundle.format !== 'dsa-vault-portable-bundle' || bundle.problems.length !== 1 || bundle.tricks.length !== 1) {
      throw new Error('Exported bundle missing expected data');
    }
    console.log('✅ 3. Portable JSON bundle export verified.');

    // 4. Simulate copying vault-data folder to a USB drive / shifted folder on Device B
    await fsp.mkdir(shiftedParentDir, { recursive: true });
    await fsp.cp(deviceADir, shiftedVaultDir, { recursive: true });

    // Switch active vault to Device B (empty) first
    await axios.post(`${baseUrl}/vault/switch-dir`, {
      targetDir: deviceBDir,
      mode: 'use-target'
    });
    const emptyCheck = await axios.get(`${baseUrl}/problems`);
    if (emptyCheck.data.problems.length !== 0) {
      throw new Error('Device B empty vault should start with 0 problems');
    }
    console.log('✅ 4. Switched to clean Device B vault folder.');

    // 5. Load shifted folder (pointing to parent directory containing vault-data/)
    const switchToShifted = await axios.post(`${baseUrl}/vault/switch-dir`, {
      targetDir: shiftedParentDir,
      mode: 'use-target'
    });
    if (switchToShifted.data.vaultDir !== shiftedVaultDir) {
      throw new Error(`Expected auto-resolution to ${shiftedVaultDir}, got ${switchToShifted.data.vaultDir}`);
    }
    const loadedProbs = await axios.get(`${baseUrl}/problems`);
    const loadedTricks = await axios.get(`${baseUrl}/tricks`);
    if (loadedProbs.data.problems.length !== 1 || loadedTricks.data.tricks.length !== 1) {
      throw new Error('Shifted folder did not load problems and tricks');
    }
    console.log('✅ 5. Loading shifted folder (auto-resolving nested vault-data/) verified.');

    // 6. Test merging another problem via JSON bundle import (no duplicate overwrite)
    const extraProblemBundle = {
      ...bundle,
      problems: [
        ...bundle.problems,
        {
          title: 'Upper Bound',
          problemNumber: 'BS2',
          platform: 'TakeUForward',
          difficulty: 'Easy',
          topics: ['Binary Search'],
          customTags: ['PortableTag2']
        }
      ]
    };
    const mergeRes = await axios.post(`${baseUrl}/vault/import`, {
      bundle: extraProblemBundle,
      mode: 'merge'
    });
    if (mergeRes.data.summary.importedProblems !== 1 || mergeRes.data.summary.skippedProblems !== 1) {
      throw new Error(`Unexpected merge summary: ${JSON.stringify(mergeRes.data.summary)}`);
    }
    console.log('✅ 6. Merge import added new problem and skipped duplicate safely.');

    // 7. Test copy-current mode to Device B
    const copyRes = await axios.post(`${baseUrl}/vault/switch-dir`, {
      targetDir: deviceBDir,
      mode: 'copy-current'
    });
    if (copyRes.data.counts.problems !== 2 || copyRes.data.counts.tricks !== 1) {
      throw new Error('Copy & Move vault did not copy all items');
    }
    console.log('✅ 7. Copy & Move vault to a new destination folder verified.');

    console.log('\n🎉 ALL VAULT DISK STORAGE & DEVICE TRANSFER CHECKS PASSED! 🎉\n');
  } finally {
    if (srv) {
      srv.close();
    }
    await fsp.rm(tmpRoot, { recursive: true, force: true }).catch(() => {});
  }
}

runVaultTransferTests().catch((err) => {
  console.error('❌ Vault transfer test failed:', err);
  process.exit(1);
});
