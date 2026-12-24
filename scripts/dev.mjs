import { spawn } from 'node:child_process';
// Game server on 3000, client with live reload on 5173.
const run = (cmd, args) => spawn(cmd, args, { stdio: 'inherit' });
const kids = [run(process.execPath, ['--watch', 'server/index.ts']), run(process.execPath, ['node_modules/vite/bin/vite.js'])];
const stop = () => { for (const k of kids) k.kill(); process.exit(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
