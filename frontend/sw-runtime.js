/*
 * 生产离线运行脚本（Service Worker）。
 *
 * 同一个 service worker 同时负责两个入口：
 *   - /            工作台（Vue 单页应用）
 *   - /desk/       现场观察（移动端入口）
 *
 * 发布资源清单由构建脚本注入到 self.__RELEASE_MANIFEST__。安装时整份清单
 * 原子写入独立缓存：任何一项没取到，整次安装失败，旧版本继续服务，避免
 * 出现“新版 HTML + 旧版脚本”或只缓存了一半的中间状态。
 *
 * 缓存按发布版本分开保存，旧版本缓存不会在激活时立即删除。页面加载后把
 * 自己所属的发布版本告知本 worker，之后该页面的请求都固定从同一份发布
 * 版本缓存读取，因此同一台设备上同时打开的不同版本入口互不串资源。
 */

const MANIFEST = self.__RELEASE_MANIFEST__ || null;
const CACHE_PREFIX = 'specimen-log-release:';
const CLIENT_DB = 'specimen-log-sw';
const CLIENT_STORE = 'clients';

const FALLBACK_ASSETS = [
  './index.html',
  './desk/index.html',
  './desk/desk.css',
  './desk/main.js',
  './desk/client.js',
  './desk/manifest.webmanifest',
  './desk/icon-192.png',
  './desk/icon-512.png',
];

const RELEASE = MANIFEST || { version: 'dev', assets: FALLBACK_ASSETS };
const CURRENT_CACHE = CACHE_PREFIX + RELEASE.version;
const SCOPE = self.registration.scope;
const ASSET_LIST = RELEASE.assets.map((path) => new URL(path, SCOPE).href);
const CURRENT_VERSION = RELEASE.version;

const memoryClientVersions = new Map();

// ── 客户端版本映射：记录每个页面从哪一份发布版本加载 ──
function openClientDB() {
  return new Promise((resolve) => {
    let request;
    try {
      request = indexedDB.open(CLIENT_DB, 1);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CLIENT_STORE)) {
        db.createObjectStore(CLIENT_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

async function persistClientVersion(clientId, version, cacheName) {
  if (!clientId) return;
  memoryClientVersions.set(clientId, { version, cacheName });
  try {
    const db = await openClientDB();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(CLIENT_STORE, 'readwrite');
      tx.objectStore(CLIENT_STORE).put({ id: clientId, version, cacheName });
      tx.oncomplete = resolve;
      tx.onabort = resolve;
    });
  } catch {
    // 持久映射只是加速，内存映射已够当前会话使用
  }
}

async function readClientVersion(clientId) {
  if (!clientId) return null;
  const memory = memoryClientVersions.get(clientId);
  if (memory) return memory;
  try {
    const db = await openClientDB();
    if (!db) return null;
    const record = await new Promise((resolve) => {
      const tx = db.transaction(CLIENT_STORE, 'readonly');
      const request = tx.objectStore(CLIENT_STORE).get(clientId);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => resolve(null);
    });
    if (record) memoryClientVersions.set(clientId, record);
    return record || null;
  } catch {
    return null;
  }
}

function cacheNameForVersion(version) {
  return CACHE_PREFIX + version;
}

async function releaseCacheNames() {
  const keys = await caches.keys();
  return keys
    .filter((key) => key.startsWith(CACHE_PREFIX))
    .sort()
    .reverse();
}

// ── 安装：只有整份发布资源都拿到才算成功 ──
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CURRENT_CACHE);
      try {
        await cache.addAll(
          ASSET_LIST.map((url) => new Request(url, { cache: 'reload' })),
        );
      } catch (error) {
        // 中途断网：删掉这半份缓存，安装失败，旧版本继续服务
        await caches.delete(CURRENT_CACHE);
        throw error;
      }
      await self.skipWaiting();
    })(),
  );
});

// ── 激活：保留旧版本缓存，供仍在运行的旧页面继续读取 ──
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'all' });
      const alive = new Set(clients.map((client) => client.id));
      // 清理已经不存在的页面留下的版本映射，不动任何发布缓存
      for (const id of memoryClientVersions.keys()) {
        if (!alive.has(id)) memoryClientVersions.delete(id);
      }
      try {
        const db = await openClientDB();
        if (db) {
          await new Promise((resolve) => {
            const tx = db.transaction(CLIENT_STORE, 'readwrite');
            const store = tx.objectStore(CLIENT_STORE);
            const request = store.getAll();
            request.onsuccess = () => {
              for (const record of request.result || []) {
                if (!alive.has(record.id)) store.delete(record.id);
              }
            };
            tx.oncomplete = resolve;
            tx.onabort = resolve;
          });
        }
      } catch {
        // ignore
      }
    })(),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (data && data.type === 'CLIENT_VERSION') {
    const clientId = event.source && event.source.id;
    const version = typeof data.version === 'string' && data.version ? data.version : CURRENT_VERSION;
    const cacheName = cacheNameForVersion(version);
    event.waitUntil(persistClientVersion(clientId, version, cacheName));
    return;
  }
  if (data === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data === 'CLEAR_CACHES') {
    event.waitUntil(
      (async () => {
        await clearAllReleaseCaches();
        memoryClientVersions.clear();
      })(),
    );
  }
});

async function clearAllReleaseCaches() {
  const keys = await caches.keys();
  await Promise.all(
    keys.filter((key) => key.startsWith(CACHE_PREFIX)).map((key) => caches.delete(key)),
  );
}

// ── 请求处理 ──
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes('/api/') || url.pathname.includes('/.netlify/')) {
    event.respondWith(networkFirst(request));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(event));
    return;
  }

  event.respondWith(handleAsset(event));
});

function entryPathFor(pathname) {
  if (pathname === '/desk' || pathname.startsWith('/desk/')) return '/desk/index.html';
  return '/index.html';
}

async function preferredCache(event) {
  const clientId = event.clientId || event.resultingClientId;
  const record = await readClientVersion(clientId);
  if (record && record.cacheName) return record;
  return { version: CURRENT_VERSION, cacheName: CURRENT_CACHE };
}

async function handleNavigation(event) {
  const url = new URL(event.request.url);
  const desired = await preferredCache(event);
  const entryPath = entryPathFor(url.pathname);
  const entryUrl = new URL(entryPath, SCOPE).href;

  const candidates = [desired.cacheName];
  if (desired.cacheName !== CURRENT_CACHE) candidates.push(CURRENT_CACHE);
  for (const name of await releaseCacheNames()) {
    if (!candidates.includes(name)) candidates.push(name);
  }

  let servedVersion = '';
  let page = null;
  for (const cacheName of candidates) {
    const cached = await caches.match(entryUrl, { cacheName, ignoreVary: true });
    if (cached) {
      servedVersion = cacheName.slice(CACHE_PREFIX.length);
      page = cached;
      break;
    }
  }

  if (!page) {
    // 完全没有可用的发布缓存时，先尝试在线取一次；仍失败才返回离线说明。
    try {
      const response = await fetch(event.request);
      if (response && response.ok) page = response;
    } catch {
      // 离线
    }
    if (!page) return offlineHTML();
    // 在线取到的导航页面尚未进入预缓存（例如发布安装还没完成），
    // 先按当前发布版本登记；随后的资源请求仍受版本映射约束。
    servedVersion = CURRENT_VERSION;
  }

  // 导航页面的资源最终由 service worker 转发给新页面；新页面的请求带的是
  // resultingClientId，必须在这里先把“页面 → 发布版本”映射落库，否则预热
  // 阶段被旧客户端发起的请求会把新页面误绑到错误的版本。
  const newClientId = event.resultingClientId;
  if (newClientId) {
    const cacheName = CACHE_PREFIX + servedVersion;
    event.waitUntil(persistClientVersion(newClientId, servedVersion, cacheName));
    await persistClientVersion(newClientId, servedVersion, cacheName);
  }
  return page;
}

async function findInVersionCache(request, cacheName) {
  // 按 URL 匹配并忽略 Vary：带 crossorigin 的脚本请求会携带 Origin，
  // 与安装时预缓存的同一条资源请求头不同，按请求对象匹配会误判为未缓存。
  return caches.match(request.url, { cacheName, ignoreVary: true });
}

async function handleAsset(event) {
  const desired = await preferredCache(event);
  const cached = await findInVersionCache(event.request, desired.cacheName);
  if (cached) return cached;

  // 旧版本页面：只在它自己的发布版本里找，不串到其他版本，保证整端相容。
  if (desired.cacheName !== CURRENT_CACHE) {
    // 带哈希的资源路径本身已区分版本，可以从其他完整发布缓存中补同一份资源。
    const url = new URL(event.request.url);
    if (url.pathname.startsWith('/assets/')) {
      for (const cacheName of await releaseCacheNames()) {
        const other = await findInVersionCache(event.request, cacheName);
        if (other) return other;
      }
    }
    return unavailable();
  }

  // 当前版本：清单内资源缺失时在线补齐并写入同一版本缓存。
  try {
    const response = await fetch(event.request);
    if (response && response.ok) {
      const cache = await caches.open(CURRENT_CACHE);
      await cache.put(event.request.url, response.clone());
    }
    return response;
  } catch {
    for (const cacheName of await releaseCacheNames()) {
      if (cacheName === CURRENT_CACHE) continue;
      const other = await findInVersionCache(event.request, cacheName);
      if (other && new URL(event.request.url).pathname.startsWith('/assets/')) return other;
    }
    return unavailable();
  }
}

async function networkFirst(request) {
  try {
    return await fetch(request);
  } catch {
    const cached = await caches.match(request.url, { ignoreVary: true });
    if (cached) return cached;
    return new Response(JSON.stringify({ error: '离线不可用' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

function unavailable() {
  return new Response('离线不可用', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

function offlineHTML() {
  return new Response(
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>暂无离线版本</title><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f1f5f1"><div style="text-align:center"><h1 style="color:#182d31">还没有可用的离线版本</h1><p style="color:#4d6367">请联网完整打开一次本入口，之后即可离线使用。</p></div></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}
