/*
 * 生产发布打包脚本：在 `vite build` 之后运行。
 *
 * 1. 按产物内容算出唯一的发布版本号；
 * 2. 把版本号写入两个入口的 HTML，页面据此告知 service worker 自己属于哪份发布；
 * 3. 生成带完整资源清单的 /sw.js —— service worker 整份预缓存，缺一项就不激活。
 */
import { createHash } from 'node:crypto'
import { readFile, writeFile, rm, readdir } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
// 允许验收脚本用 RELEASE_DIST 指向别处的产物目录，默认构建输出 dist。
const dist = process.env.RELEASE_DIST
  ? fileURLToPath(new URL(process.env.RELEASE_DIST, import.meta.url))
  : join(root, 'dist')

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(full)))
    else files.push(full)
  }
  return files
}

// 旧发布遗留的 /desk/sw.js 由根路径的 /sw.js 统一接管，避免同域两级 scope 打架。
await rm(join(dist, 'desk', 'sw.js'), { force: true })

const files = (await walk(dist)).filter((file) => !file.endsWith(`${sep}sw.js`) && !file.endsWith('release.json'))

const hash = createHash('sha256')
const manifestAssets = []
for (const file of files.sort()) {
  const relativePath = relative(dist, file).split(sep).join('/')
  const contents = await readFile(file)
  // HTML 里的 app-release 标记会随版本变化，计算指纹前先剔除，避免每次重跑都换版本号。
  const stable = file.endsWith('.html')
    ? contents.toString('utf8').replace(/<meta name="app-release" content="[^"]*">\s*/g, '')
    : contents
  hash.update(relativePath).update('\0').update(stable).update('\0')
  manifestAssets.push('/' + relativePath)
}

const version = `r-${hash.digest('hex').slice(0, 12)}`

// 入口地址本身不预缓存：导航请求统一映射到 index.html，避免缓存目录跳转响应。
const assets = manifestAssets

const metaTag = `<meta name="app-release" content="${version}">`

async function injectMeta(htmlPath) {
  let html = await readFile(htmlPath, 'utf8')
  html = html.replace(/<meta name="app-release" content="[^"]*">\s*/g, '')
  html = html.replace(/<head(\s[^>]*)?>/i, (head) => `${head}${metaTag}`)
  await writeFile(htmlPath, html)
}

await injectMeta(join(dist, 'index.html'))
await injectMeta(join(dist, 'desk', 'index.html'))

const runtime = await readFile(join(root, 'sw-runtime.js'), 'utf8')
const manifest = { version, assets }
await writeFile(
  join(dist, 'sw.js'),
  `self.__RELEASE_MANIFEST__ = ${JSON.stringify(manifest)};\n${runtime}`,
)
await writeFile(join(dist, 'release.json'), JSON.stringify({ version, assets }, null, 2) + '\n')

console.log(`发布版本 ${version}，预缓存 ${assets.length} 项资源`)
