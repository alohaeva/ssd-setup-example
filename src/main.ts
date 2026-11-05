import { createServer } from 'node:http';
import { app } from './app.ts';
import { log } from './log.ts';

const port = Number(process.env.PORT ?? 3000);

createServer(app).listen(port, () => {
  log('info', 'listening', { port });
});
