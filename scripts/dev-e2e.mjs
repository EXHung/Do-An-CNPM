// E2E always uses a fresh database directory and an available port.
import { createServer } from 'node:net';
const server = createServer();
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Cannot allocate an E2E database port.');
process.env.TEST_DATABASE_PORT = String(address.port);
process.env.E2E_DATABASE = '1';
await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
await import('./dev-sp1.mjs');
