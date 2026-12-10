import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const apiDir = join(root, 'api');
const webDir = join(root, 'web');
const readyFile = join(root, '.cobalt-local', 'ready');
const host = '127.0.0.1';
const apiUrl = `http://${host}:9000/`;
const resolverPath = '/api/v1/parse';

function createResolver() {
    let latest;
    return createServer(async (request, response) => {
        const url = new URL(request.url, apiUrl);
        const share = url.searchParams.get('url');
        if (request.method !== 'GET' || url.pathname !== resolverPath || !/^https:\/\/weixin\.qq\.com\/sph\/[\w-]{1,64}$/.test(share)) {
            response.writeHead(400).end();
            return;
        }

        if (latest?.share === share && latest.expiresAt > Date.now()) {
            response.writeHead(200, { 'content-type': 'application/json' }).end(latest.body);
            return;
        }

        try {
            const upstreamUrl = new URL('https://api.bugpk.com/api/short_videos');
            upstreamUrl.searchParams.set('url', share);
            const upstream = await fetch(upstreamUrl, { signal: AbortSignal.timeout(15500), redirect: 'error' });
            if (!upstream.ok) {
                response.writeHead(upstream.status === 429 ? 429 : 502).end();
                return;
            }
            const result = await upstream.json();
            if (result.code !== 200 || result.data?.type !== 'video' || typeof result.data.url !== 'string') {
                response.writeHead(502).end();
                return;
            }

            // Cobalt checks the CDN hostname, encryption flag, and MP4 signature.
            const body = JSON.stringify({ retcode: 200, data: { video_url: result.data.url } });
            latest = { share, body, expiresAt: Date.now() + 3 * 60_000 };
            response.writeHead(200, { 'content-type': 'application/json' }).end(body);
        } catch {
            response.writeHead(502).end();
        }
    });
}

let resolver;
let api;
let web;
let stopping = false;

async function stop(code) {
    if (stopping) return;
    stopping = true;
    process.exitCode = code;
    api?.kill('SIGTERM');
    resolver?.close();
    resolver?.closeAllConnections();
    await web?.close();
}

process.on('SIGINT', () => void stop(0));
process.on('SIGTERM', () => void stop(0));

async function waitForApi(startedAt) {
    for (let attempt = 0; attempt < 40 && !stopping; attempt++) {
        const info = await fetch(apiUrl, { signal: AbortSignal.timeout(500) })
            .then(response => response.json()).catch(() => undefined);
        if (Number(info?.cobalt?.startTime) >= startedAt) return;
        await delay(200);
    }
    if (!stopping) throw new Error(`Cobalt API 未能在 ${apiUrl} 启动。`);
}

try {
    writeFileSync(readyFile, '');
    const apiEnv = join(apiDir, '.env');
    if (existsSync(apiEnv)) process.loadEnvFile(apiEnv);

    let resolverUrl = process.env.WECHAT_CHANNELS_RESOLVER_URL?.trim();
    if (!resolverUrl) {
        resolver = createResolver().listen(0, host);
        await once(resolver, 'listening');
        resolverUrl = `http://${host}:${resolver.address().port}${resolverPath}`;
        console.log('视频号解析器使用 BugPk 公开接口。');
    }

    const noProxy = [process.env.no_proxy || process.env.NO_PROXY, host, 'localhost'].filter(Boolean).join(',');
    const startedAt = Date.now();
    api = spawn(process.execPath, ['src/cobalt.js'], {
        cwd: apiDir,
        env: { ...process.env, API_URL: apiUrl, API_PORT: '9000', API_LISTEN_ADDRESS: host,
            WECHAT_CHANNELS_RESOLVER_URL: resolverUrl, NO_PROXY: noProxy, no_proxy: noProxy },
        stdio: 'inherit',
    });
    api.on('error', (error) => { console.error(error.message); void stop(1); });
    api.on('exit', () => void stop(1));
    await waitForApi(startedAt);

    if (!stopping) {
        process.chdir(webDir);
        process.env.WEB_DEFAULT_API = apiUrl;
        const requireFromWeb = createRequire(join(webDir, 'package.json'));
        const vite = await import(pathToFileURL(requireFromWeb.resolve('vite')).href);
        web = await vite.createServer({ server: { host, port: 5173, strictPort: true, https: false } });
        if (stopping) {
            await web.close();
        } else {
            await web.listen();
            if (!stopping) {
                web.printUrls();
                writeFileSync(readyFile, String(process.pid));
            }
        }
    }
} catch (error) {
    console.error(error.message);
    await stop(1);
}
