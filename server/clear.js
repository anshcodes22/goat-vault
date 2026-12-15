const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const diskStore = require('./storage/diskStore');

const clearVault = async () => {
  try {
    const resolved = diskStore.resolveDefaultVaultDir();
    await diskStore.init(resolved.vaultDir, { isPortable: resolved.isPortable });

    console.log(`Vault folder: ${diskStore.vaultDir}`);
    console.log(`Current problems in vault: ${diskStore.problems.size}`);
    console.log(`Current tricks in vault: ${diskStore.tricks.size}`);

    await diskStore.clearAll();

    console.log('DSA Vault disk storage is now completely clean and ready for your personal problems!');
    process.exit(0);
  } catch (error) {
    console.error('Error clearing vault:', error);
    process.exit(1);
  }
};

clearVault();
