const express = require('express');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const router = express.Router();

const REPO_OWNER = 'anshcodes22';
const REPO_NAME = 'goat-vault';
const REPO_BRANCH = 'main';
const REPO_ROOT = path.resolve(__dirname, '../..');

const readLocalVersion = () => {
  try {
    const pkgPath = path.join(REPO_ROOT, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return pkg.version || '1.0.0';
  } catch {
    return '1.0.0';
  }
};

const hasGitRepo = () => fs.existsSync(path.join(REPO_ROOT, '.git'));

const getLocalGitSha = async () => {
  if (!hasGitRepo()) return null;
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT });
    return stdout.trim() || null;
  } catch {
    return null;
  }
};

const parseSemver = (v) =>
  String(v || '0.0.0')
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map((n) => parseInt(n, 10) || 0);

const isNewerVersion = (remote, current) => {
  const r = parseSemver(remote);
  const c = parseSemver(current);
  for (let i = 0; i < Math.max(r.length, c.length); i++) {
    const rv = r[i] || 0;
    const cv = c[i] || 0;
    if (rv > cv) return true;
    if (rv < cv) return false;
  }
  return false;
};

const fetchGitHubJson = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'goat-vault-updater',
        Accept: 'application/vnd.github+json'
      },
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`GitHub API ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

const pickReleaseAsset = (assets = []) => {
  if (!Array.isArray(assets) || !assets.length) return null;
  const plat = process.platform;
  const match = assets.find((a) => {
    const name = (a.name || '').toLowerCase();
    if (plat === 'win32') return name.endsWith('.exe') || name.endsWith('.zip');
    if (plat === 'darwin') return name.endsWith('.dmg');
    return name.endsWith('.appimage') || name.endsWith('.deb');
  });
  return (match || assets[0]).browser_download_url || null;
};

router.get('/check', async (_req, res) => {
  const currentVersion = readLocalVersion();
  const localSha = await getLocalGitSha();
  const releaseFallbackUrl = `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
  const repoUrl = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;

  try {
    const [commitData, releaseData] = await Promise.all([
      fetchGitHubJson(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/commits/${REPO_BRANCH}`),
      fetchGitHubJson(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`).catch(() => null)
    ]);

    const remoteSha = commitData?.sha || null;
    const latestCommitMessage = commitData?.commit?.message?.split('\n')[0] || '';
    const latestCommitDate = commitData?.commit?.committer?.date || commitData?.commit?.author?.date || null;
    const latestVersion = releaseData?.tag_name
      ? releaseData.tag_name.replace(/^v/i, '')
      : currentVersion;
    const releaseUrl = releaseData?.html_url || releaseFallbackUrl;
    const downloadUrl = pickReleaseAsset(releaseData?.assets);

    let updateAvailable = false;
    let aheadBy = 0;
    let behindBy = 0;
    let aheadOfRemote = false;
    const mode = localSha ? 'git' : 'release';

    if (localSha && remoteSha) {
      if (localSha !== remoteSha) {
        try {
          const cmp = await fetchGitHubJson(
            `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/compare/${localSha}...${remoteSha}`
          );
          // compare local...remote: ahead_by = commits on remote not in local
          aheadBy = cmp?.ahead_by || 0;
          behindBy = cmp?.behind_by || 0;
          updateAvailable = aheadBy > 0;
          aheadOfRemote = !updateAvailable && behindBy > 0;
        } catch {
          // Local SHA might not exist on GitHub yet (unpushed local commit).
          // Treat as ahead/diverged unless release version is strictly newer.
          updateAvailable = Boolean(releaseData?.tag_name && isNewerVersion(latestVersion, currentVersion));
          aheadOfRemote = !updateAvailable;
        }
      }
    } else if (releaseData?.tag_name) {
      updateAvailable = isNewerVersion(latestVersion, currentVersion);
    }

    return res.json({
      success: true,
      repo: `${REPO_OWNER}/${REPO_NAME}`,
      repoUrl,
      branch: REPO_BRANCH,
      mode,
      currentVersion,
      latestVersion,
      currentCommit: localSha ? localSha.slice(0, 7) : null,
      latestCommit: remoteSha ? remoteSha.slice(0, 7) : null,
      latestCommitMessage,
      latestCommitDate,
      aheadBy,
      behindBy,
      aheadOfRemote,
      updateAvailable,
      releaseUrl,
      downloadUrl,
      releaseNotes: releaseData?.body || '',
      checkedAt: new Date().toISOString()
    });
  } catch (err) {
    return res.status(502).json({
      success: false,
      repo: `${REPO_OWNER}/${REPO_NAME}`,
      repoUrl,
      mode: localSha ? 'git' : 'release',
      currentVersion,
      currentCommit: localSha ? localSha.slice(0, 7) : null,
      updateAvailable: false,
      message: `Unable to check GitHub for updates: ${err.message}`,
      checkedAt: new Date().toISOString()
    });
  }
});

router.post('/apply', async (_req, res) => {
  const localSha = await getLocalGitSha();
  const releaseFallbackUrl = `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`;

  // Packaged desktop build without .git: direct user to GitHub release asset
  if (!localSha) {
    try {
      const releaseData = await fetchGitHubJson(
        `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`
      );
      return res.json({
        success: true,
        mode: 'release',
        releaseUrl: releaseData?.html_url || releaseFallbackUrl,
        downloadUrl: pickReleaseAsset(releaseData?.assets),
        message: 'Release update found. Download the installer to finish updating.'
      });
    } catch {
      return res.json({
        success: true,
        mode: 'release',
        releaseUrl: releaseFallbackUrl,
        downloadUrl: null,
        message: 'Opening GitHub releases page.'
      });
    }
  }

  try {
    // Check working tree cleanliness so we never overwrite uncommitted work
    const { stdout: statusOut } = await execFileAsync('git', ['status', '--porcelain'], { cwd: REPO_ROOT });
    if (statusOut.trim().length > 0) {
      return res.status(409).json({
        success: false,
        mode: 'git',
        dirty: true,
        message:
          'Local uncommitted changes were detected. Commit or stash your changes before pulling the latest update from GitHub.'
      });
    }

    await execFileAsync('git', ['pull', '--ff-only', 'origin', REPO_BRANCH], {
      cwd: REPO_ROOT,
      timeout: 60000
    });

    // Rebuild client bundle so static/production views reflect the update immediately
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    await execFileAsync(npmCmd, ['run', 'build'], {
      cwd: REPO_ROOT,
      timeout: 120000
    });

    const newSha = await getLocalGitSha();
    return res.json({
      success: true,
      mode: 'git',
      updatedCommit: newSha ? newSha.slice(0, 7) : null,
      message: 'Updated from GitHub and rebuilt successfully. Reloading...'
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      mode: 'git',
      message: `Update failed: ${err.message}`
    });
  }
});

module.exports = router;
