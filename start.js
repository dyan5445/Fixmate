// Starts everything: settings, database, demo data, API and website. Run with `npm run dev` or start.bat.
const { spawn, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const root = __dirname;
const server = path.join(root, 'server');
const client = path.join(root, 'client');
const children = [];
let database;
let stopping = false;

const portOpen = (port) => new Promise((resolve) => {
  const socket = net.connect({ port, host: '127.0.0.1' });
  socket.once('connect', () => { socket.destroy(); resolve(true); });
  socket.once('error', () => resolve(false));
});

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  children.forEach((child) => child.kill());
  await database?.stop({ doCleanup: false }).catch(() => {});
  process.exit(code);
}

function run(args, cwd) {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit' });
  children.push(child);
  child.on('exit', (code) => stop(code ?? 0));
  return child;
}

function prepareEnv() {
  const file = path.join(server, '.env');
  if (!fs.existsSync(file)) fs.copyFileSync(path.join(server, '.env.example'), file);
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes('JWT_SECRET=replace-me-with-a-long-random-string')) {
    const secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(file, text.replace('replace-me-with-a-long-random-string', secret));
    console.log('Created a private JWT secret in server/.env');
  }
  process.loadEnvFile(file);
}

// Uses a MongoDB that is already running; otherwise starts one that keeps its data in ~/fixmate-db
async function startDatabase() {
  const local = /^mongodb:\/\/(?:127\.0\.0\.1|localhost):(\d+)/.exec(process.env.MONGO_URI || '');
  if (!local) return; // Atlas or another remote database
  const port = Number(local[1]);
  if (await portOpen(port)) return console.log('Using the MongoDB that is already running');

  console.log('Starting MongoDB (the first run may download it, which takes a few minutes)...');
  const { MongoMemoryServer } = require(path.join(server, 'node_modules', 'mongodb-memory-server'));
  const dbPath = path.join(os.homedir(), 'fixmate-db');
  fs.mkdirSync(dbPath, { recursive: true });
  database = await MongoMemoryServer.create({
    instance: { port, dbPath, storageEngine: 'wiredTiger', launchTimeout: 60000 },
  });
  console.log(`MongoDB is running. Data is saved in ${dbPath}`);
}

async function main() {
  process.chdir(root);
  for (const dir of [server, client]) {
    if (fs.existsSync(path.join(dir, 'node_modules'))) continue;
    console.log(`Installing packages in ${path.basename(dir)}...`);
    const result = spawnSync('npm install', { cwd: dir, stdio: 'inherit', shell: true });
    if (result.status !== 0) throw new Error('Could not install packages. Check your internet connection.');
  }
  prepareEnv();

  const apiPort = Number(process.env.PORT || 4000);
  if (await portOpen(apiPort)) {
    throw new Error(`Port ${apiPort} is in use. FixMate may already be running: close its other terminals and try again.`);
  }
  await startDatabase();

  const seed = spawnSync(process.execPath, ['src/seed.js'], { cwd: server, stdio: 'inherit' });
  if (seed.status !== 0) throw new Error('Could not reach the database. See the error above.');

  run(['src/index.js'], server);
  for (let i = 0; !(await portOpen(apiPort)); i++) {
    if (i > 120) throw new Error('The API did not start. See the error above.');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  run([path.join(client, 'node_modules', 'vite', 'bin', 'vite.js'), '--open'], client);
  console.log('\nFixMate is starting. Keep this window open; press Ctrl+C to stop.\n');
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
main().catch((err) => {
  console.error(`\n${err.message}`);
  stop(1);
});
