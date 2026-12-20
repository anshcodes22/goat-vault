const express = require('express');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const diskStore = require('../storage/diskStore');

const router = express.Router();

const getPatternsFilePath = () => path.join(diskStore.vaultDir, 'patterns.json');

const readPatternsMap = async () => {
  const filePath = getPatternsFilePath();
  if (!fs.existsSync(filePath)) return {};
  try {
    const raw = await fsp.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

const writePatternsMap = async (map) => {
  const filePath = getPatternsFilePath();
  const dir = path.dirname(filePath);
  await fsp.mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
  await fsp.writeFile(tempPath, JSON.stringify(map, null, 2), 'utf8');
  await fsp.rename(tempPath, filePath);
};

// GET /api/patterns — all saved pattern descriptions
router.get('/', async (_req, res, next) => {
  try {
    const patterns = await readPatternsMap();
    return res.json({ success: true, patterns });
  } catch (err) {
    next(err);
  }
});

// PUT /api/patterns/:name — save or update description for a pattern
router.put('/:name', async (req, res, next) => {
  try {
    const patternName = decodeURIComponent(req.params.name || '').trim();
    if (!patternName) {
      return res.status(400).json({ success: false, message: 'Pattern name is required.' });
    }

    const description = typeof req.body?.description === 'string' ? req.body.description : '';
    const map = await readPatternsMap();
    map[patternName] = {
      name: patternName,
      description,
      updatedAt: new Date().toISOString()
    };

    await writePatternsMap(map);
    return res.json({ success: true, pattern: map[patternName], patterns: map });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
