#!/usr/bin/env node
// Starts both the Multiplayer WebSocket+SQLite Server and Vite Frontend together in one command.

import { spawn } from 'node:child_process';

const mp = spawn('node', ['server/index.mjs'], { stdio: 'inherit' });
const vite = spawn('npx', ['vite', '--host', 'localhost', '--port', '5173'], { stdio: 'inherit' });

const shutdown = () => {
  mp.kill('SIGTERM');
  vite.kill('SIGTERM');
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
