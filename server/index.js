const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const diskStore = require('./storage/diskStore');
const errorHandler = require('./middleware/errorHandler');
const { setOnVaultDirChanged } = require('./controllers/vaultController');

// Routes
const problemRoutes = require('./routes/problemRoutes');
const tagRoutes = require('./routes/tagRoutes');
const statsRoutes = require('./routes/statsRoutes');
const trickRoutes = require('./routes/trickRoutes');
const vaultRoutes = require('./routes/vaultRoutes');
const updateRoutes = require('./routes/updateRoutes');
const patternRoutes = require('./routes/patternRoutes');

const createApp = ({ serveStatic = false, clientDistDir } = {}) => {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  if (process.env.NODE_ENV !== 'production') {
    app.use(morgan('dev'));
  }

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date(),
      service: 'GOAT Vault API',
      storage: 'disk',
      vaultDir: diskStore.vaultDir
    });
  });

  // Mount Routes
  app.use('/api/problems', problemRoutes);
  app.use('/api/tags', tagRoutes);
  app.use('/api/stats', statsRoutes);
  app.use('/api/tricks', trickRoutes);
  app.use('/api/vault', vaultRoutes);
  app.use('/api/updates', updateRoutes);
  app.use('/api/patterns', patternRoutes);

  // Serve frontend static build in production / desktop mode
  const resolvedDist = clientDistDir || path.join(__dirname, '../client/dist');
  if (serveStatic || process.env.NODE_ENV === 'production') {
    app.use(express.static(resolvedDist));
    app.get(/(.*)/, (req, res) => {
      res.sendFile(path.resolve(resolvedDist, 'index.html'));
    });
  } else {
    app.use((req, res) => {
      res.status(404).json({
        success: false,
        message: `Route not found: ${req.originalUrl}`
      });
    });
  }

  app.use(errorHandler);
  return app;
};

const startServer = async ({
  port = process.env.PORT || 5000,
  host = '127.0.0.1',
  dataDir,
  isPortable,
  portableRoot,
  fallbackUserDataDir,
  serveStatic = false,
  clientDistDir,
  onVaultDirChanged
} = {}) => {
  if (onVaultDirChanged) {
    setOnVaultDirChanged(onVaultDirChanged);
  }

  let resolvedDir = dataDir;
  let portableFlag = isPortable;
  if (!resolvedDir) {
    const resolved = diskStore.resolveDefaultVaultDir({ portableRoot, fallbackUserDataDir });
    resolvedDir = resolved.vaultDir;
    portableFlag = resolved.isPortable;
  }

  await diskStore.init(resolvedDir, { isPortable: portableFlag });

  const app = createApp({ serveStatic, clientDistDir });

  return new Promise((resolve, reject) => {
    const server = app.listen(port, host, () => {
      const address = server.address();
      const actualPort = typeof address === 'object' && address ? address.port : port;
      console.log(`GOAT Vault Server running on http://${host}:${actualPort} (vault: ${diskStore.vaultDir})`);
      resolve({ app, server, port: actualPort, vaultDir: diskStore.vaultDir });
    });

    server.on('error', reject);
  });
};

if (require.main === module) {
  startServer({
    port: process.env.PORT || 5000,
    host: process.env.HOST || '127.0.0.1',
    serveStatic: process.env.NODE_ENV === 'production'
  }).catch((err) => {
    console.error('Failed to start GOAT Vault server:', err);
    process.exit(1);
  });
}

process.on('unhandledRejection', (err) => {
  console.error(`Unhandled Rejection Error: ${err && err.message ? err.message : err}`);
});

module.exports = {
  createApp,
  startServer,
  diskStore
};
