const express = require('express');
const router = express.Router();
const {
  getVaultInfo,
  exportVault,
  importVault,
  importFromFolder,
  switchVaultDir,
  importFromMongoDB
} = require('../controllers/vaultController');

router.get('/info', getVaultInfo);
router.get('/export', exportVault);
router.post('/import', importVault);
router.post('/import-folder', importFromFolder);
router.post('/switch-dir', switchVaultDir);
router.post('/import-mongodb', importFromMongoDB);

module.exports = router;
