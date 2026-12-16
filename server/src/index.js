import { createApp } from './app.js';
import { config } from './config.js';
import { closeDb, db } from './db.js';

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log('──────────────────────────────────────────────');
  console.log(`  deco-tree server  [${config.nodeEnv}]`);
  console.log(`  listening : http://${config.host}:${config.port}`);
  console.log(`  database  : ${config.dbPath}`);
  console.log(`  unlock at : ${config.unlockTime.toISOString()}  (${config.unlockTimeRaw})`);
  console.log(`  static    : ${config.clientDist}`);
  console.log('──────────────────────────────────────────────');
});

server.on('error', (err) => {
  console.error('[server] listen error:', err.message);
  process.exit(1);
});

let closing = false;
function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`\n[server] ${signal} received, shutting down...`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
  // 兜底：10 秒内没有优雅退出则强制结束
  setTimeout(() => process.exit(0), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// 定期 WAL checkpoint，避免 -wal 文件无限增长
const checkpointTimer = setInterval(
  () => {
    try {
      db.pragma('wal_checkpoint(PASSIVE)');
    } catch {
      /* 忽略 */
    }
  },
  30 * 60 * 1000
);
checkpointTimer.unref();
