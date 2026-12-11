/** Disposable localhost API for visually checking the catalogue against 20 seeded fixtures. */
import express from 'express';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const port = Number(process.env.CATALOGUE_PREVIEW_PORT ?? 5050);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid preview port');
const mongod = await MongoMemoryServer.create({ binary: { version: '7.0.24' } });
const uri = mongod.getUri('catalogue_preview');
const env = { ...process.env, NODE_ENV: 'test', MONGODB_URI: uri,
  JWT_SECRET: 'catalogue-preview-only-secret', APP_PUBLIC_URL: 'http://localhost:3000',
  SMTP_HOST: '127.0.0.1', SMTP_FROM: 'fixture@example.test' };
let server: ReturnType<ReturnType<typeof express>['listen']> | undefined;
const stop = async () => {
  await new Promise<void>(resolve => server?.close(() => resolve()) ?? resolve());
  await mongoose.disconnect();
  await mongod.stop();
};
try {
  await promisify(execFile)(process.execPath, ['--import', 'tsx', 'src/seed/catalogue-preview.ts'], { env, timeout: 30000 });
  Object.assign(process.env, env);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, autoIndex: false });
  const { default: catalogueRoutes } = await import('../routes/family-catalogue.routes.js');
  const app = express();
  app.use('/api/v1/catalogue', catalogueRoutes);
  app.get('/health', (_req, res) => res.json({ status: 'ok', database: 'disposable catalogue_preview' }));
  server = app.listen(port, '127.0.0.1', () => {
    console.log(`20-product disposable catalogue API: http://127.0.0.1:${port}/api/v1/catalogue`);
    console.log('Press Ctrl+C to stop and remove the temporary database.');
  });
  server.on('error', async error => { console.error(error); await stop(); process.exitCode = 1; });
  process.once('SIGINT', () => { void stop().then(() => { process.exitCode = 0; }); });
  process.once('SIGTERM', () => { void stop().then(() => { process.exitCode = 0; }); });
} catch (error) {
  console.error(error);
  await stop();
  process.exitCode = 1;
}
