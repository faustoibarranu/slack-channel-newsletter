const { createApp, BASE_PATH } = require('./app');
const db = require('./db');

const app = createApp(db);
const PORT = process.env.PORT || 3001;

const server = app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
  console.log(`App available at http://localhost:${PORT}${BASE_PATH}/`);
});

function shutdown(signal) {
  console.log(`${signal} received — shutting down`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
