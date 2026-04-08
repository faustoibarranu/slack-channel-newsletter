const fs = require('fs');
const path = require('path');
const { createApp, BASE_PATH } = require('./app');
const db = require('./db');

const app = createApp(db);
const PREFERRED_PORT = parseInt(process.env.PORT, 10) || 3001;
const MAX_PORT_ATTEMPTS = 10;
const PORT_FILE = path.join(__dirname, '..', '.dev-server-port');

function tryListen(port, attempts) {
  const server = app.listen(port, () => {
    if (port !== PREFERRED_PORT) {
      console.log(`Port ${PREFERRED_PORT} is in use, using ${port} instead`);
    }
    console.log(`Server listening on port ${port}`);
    console.log(`App available at http://localhost:${port}${BASE_PATH}/`);

    try { fs.writeFileSync(PORT_FILE, String(port)); } catch (_) { /* dev-only convenience */ }
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempts > 1) {
      tryListen(port + 1, attempts - 1);
    } else {
      console.error(`Failed to start server: ${err.message}`);
      process.exit(1);
    }
  });

  function shutdown(signal) {
    console.log(`${signal} received — shutting down`);
    try { fs.unlinkSync(PORT_FILE); } catch (_) { /* best-effort cleanup */ }
    server.close(() => {
      db.close();
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

tryListen(PREFERRED_PORT, MAX_PORT_ATTEMPTS);
