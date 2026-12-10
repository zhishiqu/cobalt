import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const stateDir = join(root, '.cobalt-local');
const logFile = join(stateDir, 'server.log');
const label = `org.imput.cobalt.local.${createHash('sha256').update(root).digest('hex').slice(0, 12)}`;
const service = `gui/${process.getuid?.()}/${label}`;
const action = process.argv[2];

const launchctl = (...args) => spawnSync('/bin/launchctl', args, { encoding: 'utf8' });
const job = () => launchctl('print', service);

function findNode() {
    const apiDir = join(root, 'api');
    if (!existsSync(join(apiDir, 'node_modules', 'isolated-vm')) || !existsSync(join(root, 'web', 'node_modules', 'vite'))) {
        throw new Error('请先在项目根目录运行 pnpm install。');
    }

    const nvmVersions = join(process.env.NVM_DIR || join(homedir(), '.nvm'), 'versions', 'node');
    const installed = existsSync(nvmVersions) ? readdirSync(nvmVersions) : [];
    const candidates = [process.execPath, ...installed
        .filter(version => /^v22\./.test(version))
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
        .map(version => join(nvmVersions, version, 'bin', 'node'))];
    const executable = candidates.find(node =>
        spawnSync(node, ['-e', 'require("isolated-vm")'], { cwd: apiDir }).status === 0
    );
    if (!executable) throw new Error('当前 Node.js 无法加载 API 依赖。请切换到 Node.js 22 并运行 pnpm install。');
    return executable;
}

function isReady(pid) {
    try {
        return pid && readFileSync(join(stateDir, 'ready'), 'utf8') === pid;
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return false;
    }
}

async function start() {
    mkdirSync(stateDir, { recursive: true, mode: 0o700 });
    const existing = job();
    if (existing.status !== 0) {
        const result = launchctl('submit', '-l', label, '-o', logFile, '-e', logFile, '--',
            findNode(), join(root, 'scripts', 'cobalt-dev.mjs'));
        if (result.status !== 0 && job().status !== 0) {
            throw new Error(`无法启动 Cobalt。${result.stderr.trim()}`);
        }
    } else if (existing.stdout.includes('state = not running')) {
        const result = launchctl('kickstart', service);
        if (result.status !== 0) throw new Error(`无法重新启动 Cobalt。${result.stderr.trim()}`);
    }

    for (let attempt = 0; attempt < 60; attempt++) {
        const status = job();
        const pid = status.stdout.match(/^\s*pid = (\d+)$/m)?.[1];
        if (isReady(pid)) {
            console.log('Cobalt 已启动：http://127.0.0.1:5173/');
            return;
        }
        if (status.status !== 0 || status.stdout.includes('state = not running')) break;
        await delay(250);
    }
    throw new Error(`Cobalt 启动失败，请查看日志：${logFile}`);
}

function stop() {
    if (job().status !== 0) {
        console.log('Cobalt 已停止。');
        return;
    }
    const result = launchctl('bootout', '--wait', service);
    if (result.status !== 0 && job().status === 0) {
        throw new Error(`无法停止 Cobalt。${result.stderr.trim()}`);
    }
    console.log('Cobalt 已停止。');
}

try {
    if (process.platform !== 'darwin') throw new Error('这些命令适用于 macOS。Windows 请使用项目中的 PowerShell 启停脚本。');
    if (action === 'start') await start();
    else if (action === 'stop') stop();
    else throw new Error('请运行 pnpm start 或 pnpm stop。');
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
