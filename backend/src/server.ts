import app from './app.js';
import { env } from './config/env.js';

export async function startServer(): Promise<void> {
  const server = app.listen(env.port, () => {
    console.log(`DroneLite backend listening on http://localhost:${env.port}`);
  });

  const shutdown = (): void => {
    server.close(() => {
      process.exit(0);
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
