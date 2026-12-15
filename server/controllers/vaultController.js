const diskStore = require('../storage/diskStore');

let onVaultDirChangedCallback = null;

const setOnVaultDirChanged = (cb) => {
  onVaultDirChangedCallback = typeof cb === 'function' ? cb : null;
};

// @desc    Get current disk storage info and metrics
// @route   GET /api/vault/info
const getVaultInfo = async (req, res, next) => {
  try {
    const info = await diskStore.getVaultInfo();
    res.json({ success: true, ...info });
  } catch (error) {
    next(error);
  }
};

// @desc    Export full portable vault bundle
// @route   GET /api/vault/export
const exportVault = async (req, res, next) => {
  try {
    const bundle = diskStore.exportBundle();
    res.json({ success: true, bundle });
  } catch (error) {
    next(error);
  }
};

// @desc    Import portable vault bundle JSON
// @route   POST /api/vault/import
const importVault = async (req, res, next) => {
  try {
    const { bundle, mode = 'merge' } = req.body;
    if (!bundle) {
      return res.status(400).json({ success: false, message: 'Vault bundle payload is required' });
    }
    if (!['merge', 'replace'].includes(mode)) {
      return res.status(400).json({ success: false, message: 'Invalid import mode' });
    }

    const summary = await diskStore.importBundle(bundle, { mode });
    res.json({
      success: true,
      message: `Vault import (${mode}) completed`,
      summary
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Import data directly from another vault folder on disk
// @route   POST /api/vault/import-folder
const importFromFolder = async (req, res, next) => {
  try {
    const { sourceDir, mode = 'merge' } = req.body;
    if (!sourceDir || !sourceDir.trim()) {
      return res.status(400).json({ success: false, message: 'Source folder path is required' });
    }
    if (!['merge', 'replace'].includes(mode)) {
      return res.status(400).json({ success: false, message: 'Invalid import mode' });
    }

    const bundle = await diskStore.readBundleFromDirectory(sourceDir.trim());
    const summary = await diskStore.importBundle(bundle, { mode });
    res.json({
      success: true,
      message: `Imported data from ${bundle.resolvedDir}`,
      resolvedDir: bundle.resolvedDir,
      summary
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to read vault folder'
    });
  }
};

// @desc    Switch active disk storage folder
// @route   POST /api/vault/switch-dir
const switchVaultDir = async (req, res, next) => {
  try {
    const { targetDir, mode = 'use-target' } = req.body;
    if (!targetDir || !targetDir.trim()) {
      return res.status(400).json({ success: false, message: 'Target folder path is required' });
    }
    if (!['use-target', 'copy-current'].includes(mode)) {
      return res.status(400).json({ success: false, message: 'Invalid switch mode' });
    }

    const result = await diskStore.switchVaultDir(targetDir.trim(), { mode });
    if (onVaultDirChangedCallback) {
      await onVaultDirChangedCallback(result.vaultDir);
    }

    const info = await diskStore.getVaultInfo();
    res.json({
      success: true,
      message: `Active vault folder switched to ${result.vaultDir}`,
      ...result,
      info
    });
  } catch (error) {
    next(error);
  }
};

// @desc    One-click migration from legacy local MongoDB database
// @route   POST /api/vault/import-mongodb
const importFromMongoDB = async (req, res, next) => {
  let mongooseConn = null;
  try {
    let mongoose;
    try {
      mongoose = require('mongoose');
    } catch {
      return res.status(400).json({
        success: false,
        message: 'Mongoose dependency is not available in this build.'
      });
    }

    const uri = (req.body && req.body.uri) || process.env.MONGODB_URI || 'mongodb://localhost:27017/dsa_vault';
    mongooseConn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 3000 }).asPromise();

    const db = mongooseConn.db;
    const problems = await db.collection('problems').find({}).toArray();
    const tricks = await db.collection('tricks').find({}).toArray();
    const tags = await db.collection('tags').find({}).toArray();

    const bundle = {
      format: 'dsa-vault-portable-bundle',
      schemaVersion: 1,
      problems: problems.map((p) => ({ ...p, _id: String(p._id) })),
      tricks: tricks.map((t) => ({ ...t, _id: String(t._id) })),
      tags: tags.map((tg) => ({ ...tg }))
    };

    const summary = await diskStore.importBundle(bundle, { mode: 'merge' });
    res.json({
      success: true,
      message: `Migrated from MongoDB (${uri})`,
      summary
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: `Could not connect to MongoDB: ${error.message}`
    });
  } finally {
    if (mongooseConn) {
      await mongooseConn.close().catch(() => {});
    }
  }
};

module.exports = {
  getVaultInfo,
  exportVault,
  importVault,
  importFromFolder,
  switchVaultDir,
  importFromMongoDB,
  setOnVaultDirChanged
};
