#!/usr/bin/env tsx
/**
 * Sync WeRead (微信读书) bookshelf, reading progress, covers, and optional highlights
 * into `src/data/weread-shelf.json` and `public/img/books/*.webp`.
 *
 * Usage:
 *   pnpm sync:weread                     # reads WEREAD_COOKIE from env or .env
 *   pnpm sync:weread --no-highlights     # skip per-book highlights/notes requests
 *   pnpm sync:weread --from-json ./shelf.json  # import saved shelf JSON offline
 *   pnpm sync:weread --allow-expired     # warn without failing CI when cookie expired
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { ReadingHighlight } from '../src/lib/config/types';
import {
  normalizeWereadShelfPayload,
  parseWereadCookieHeader,
  parseWereadHighlightsPayload,
  type RawWereadBookmarkPayload,
  type RawWereadReviewPayload,
  type RawWereadShelfPayload,
  upgradeWereadCoverUrl,
} from '../src/lib/weread/parser';

const ROOT = process.cwd();
const OUTPUT_JSON = path.join(ROOT, 'src/data/weread-shelf.json');
const COVERS_DIR = path.join(ROOT, 'public/img/books');
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface SyncOptions {
  cookie?: string;
  fromJson?: string;
  fetchHighlights: boolean;
  downloadCovers: boolean;
  forceCovers: boolean;
  allowExpired: boolean;
  dryRun: boolean;
  help: boolean;
}

function printHelp(): void {
  console.log(
    `
微信读书书架同步工具 (pnpm sync:weread)

用法:
  pnpm sync:weread [选项]

选项:
  --cookie <str>       直接传入微信读书 Cookie（默认读取环境变量或 .env 中的 WEREAD_COOKIE）
  --from-json <path>   从本地保存的 /web/shelf/sync JSON 文件离线导入
  --no-highlights      跳过每本书的划线/想法拉取（速度更快）
  --no-covers          跳过下载书籍封面到本地 WebP
  --force-covers       强制重新下载已存在的封面图
  --allow-expired      Cookie 过期时仅告警并保留旧快照（CI 定时任务推荐）
  --dry-run            仅预览统计，不写入文件
  -h, --help           显示此帮助信息

如何获取 WEREAD_COOKIE:
  1. 浏览器打开 https://weread.qq.com/ 并微信扫码登录
  2. 打开开发者工具 (F12) → Network (网络) → 刷新页面
  3. 选中任意 weread.qq.com 请求，复制 Request Headers 中的 Cookie 值
  4. 写入项目根目录 .env 文件:
     WEREAD_COOKIE="wr_vid=...; wr_skey=..."
`.trim(),
  );
}

function parseCliArgs(argv: string[]): SyncOptions {
  const opts: SyncOptions = {
    fetchHighlights: true,
    downloadCovers: true,
    forceCovers: false,
    allowExpired: false,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--no-highlights') opts.fetchHighlights = false;
    else if (arg === '--no-covers') opts.downloadCovers = false;
    else if (arg === '--force-covers') opts.forceCovers = true;
    else if (arg === '--allow-expired') opts.allowExpired = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--cookie' && argv[i + 1]) {
      opts.cookie = argv[i + 1];
      i += 1;
    } else if (arg === '--from-json' && argv[i + 1]) {
      opts.fromJson = argv[i + 1];
      i += 1;
    }
  }
  return opts;
}

function readCookieFromDotEnv(): string | undefined {
  const envPath = path.join(ROOT, '.env');
  if (!existsSync(envPath)) return undefined;
  const content = readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^WEREAD_COOKIE\s*=\s*(.+)$/);
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

function mergeCookies(existing: string, setCookies: string[]): string {
  if (setCookies.length === 0) return existing;
  const map = new Map<string, string>();
  for (const part of existing.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map.set(k, v);
  }
  for (const header of setCookies) {
    const first = header.split(';')[0]?.trim() ?? '';
    const idx = first.indexOf('=');
    if (idx <= 0) continue;
    const k = first.slice(0, idx).trim();
    const v = first.slice(idx + 1).trim();
    if (k && v) map.set(k, v);
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

function getSetCookies(headers: Headers): string[] {
  const maybeFn = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof maybeFn === 'function') return maybeFn.call(headers);
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

class WereadAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WereadAuthError';
  }
}

class WereadClient {
  private cookie: string;

  constructor(cookie: string) {
    this.cookie = cookie;
  }

  private headers(): Record<string, string> {
    return {
      Cookie: this.cookie,
      'User-Agent': USER_AGENT,
      Referer: 'https://weread.qq.com/',
      Origin: 'https://weread.qq.com',
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    };
  }

  async warmUp(): Promise<void> {
    try {
      const res = await fetch('https://weread.qq.com/', {
        headers: {
          Cookie: this.cookie,
          'User-Agent': USER_AGENT,
        },
        redirect: 'manual',
      });
      this.cookie = mergeCookies(this.cookie, getSetCookies(res.headers));
    } catch {
      // Non-fatal; proceed to API request directly
    }
  }

  async getJson<T>(url: string): Promise<T> {
    const res = await fetch(url, { headers: this.headers() });
    this.cookie = mergeCookies(this.cookie, getSetCookies(res.headers));

    if (res.status === 401 || res.status === 403) {
      throw new WereadAuthError(`微信读书返回 HTTP ${res.status}，Cookie 可能已失效。`);
    }
    if (!res.ok) {
      throw new Error(`请求失败 (${res.status}): ${url}`);
    }

    const data = (await res.json()) as T & { errcode?: number; errmsg?: string };
    if (data && typeof data === 'object' && typeof data.errcode === 'number' && data.errcode !== 0) {
      if (data.errcode === -2012 || data.errcode === -2010 || data.errcode === -2013) {
        throw new WereadAuthError(`微信读书登录态已过期 (errcode=${data.errcode}: ${data.errmsg ?? 'auth expired'})。`);
      }
      throw new Error(`微信读书接口返回错误 (errcode=${data.errcode}): ${data.errmsg ?? 'unknown'}`);
    }
    return data;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function downloadCoverToWebp(bookId: string, rawCover: string, force: boolean): Promise<string | undefined> {
  const safeId = bookId.replace(/[^a-zA-Z0-9_-]+/g, '');
  if (!safeId) return undefined;
  const filename = `${safeId}.webp`;
  const targetPath = path.join(COVERS_DIR, filename);
  const publicPath = `/img/books/${filename}`;

  if (!force && existsSync(targetPath)) return publicPath;

  const coverUrl = upgradeWereadCoverUrl(rawCover);
  if (!coverUrl) return undefined;

  try {
    const res = await fetch(coverUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Referer: 'https://weread.qq.com/',
      },
    });
    if (!res.ok) return undefined;
    const buffer = Buffer.from(await res.arrayBuffer());
    mkdirSync(COVERS_DIR, { recursive: true });
    await sharp(buffer).resize(320, 448, { fit: 'cover', position: 'centre' }).webp({ quality: 82 }).toFile(targetPath);
    return publicPath;
  } catch {
    return undefined;
  }
}

async function fetchBookHighlights(client: WereadClient, bookId: string): Promise<ReadingHighlight[]> {
  try {
    const [bookmarks, reviews] = await Promise.all([
      client
        .getJson<RawWereadBookmarkPayload>(`https://weread.qq.com/web/book/bookmarklist?bookId=${encodeURIComponent(bookId)}`)
        .catch(() => undefined),
      client
        .getJson<RawWereadReviewPayload>(
          `https://weread.qq.com/web/review/list?bookId=${encodeURIComponent(bookId)}&listType=11&mine=1&synckey=0`,
        )
        .catch(() => undefined),
    ]);
    return parseWereadHighlightsPayload(bookmarks, reviews, 8);
  } catch {
    return [];
  }
}

async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  let shelfPayload: RawWereadShelfPayload;
  let client: WereadClient | null = null;

  if (options.fromJson) {
    const resolved = path.resolve(ROOT, options.fromJson);
    shelfPayload = JSON.parse(readFileSync(resolved, 'utf8')) as RawWereadShelfPayload;
    console.log(`[weread] 已从离线文件加载书架数据: ${resolved}`);
  } else {
    const rawCookie = options.cookie ?? process.env.WEREAD_COOKIE ?? readCookieFromDotEnv() ?? '';
    let cookie: string;
    try {
      cookie = parseWereadCookieHeader(rawCookie);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (options.allowExpired) {
        console.warn(`[weread] 跳过同步: ${message}`);
        return;
      }
      console.error(`[weread] ${message}`);
      console.error('[weread] 运行 `pnpm sync:weread --help` 查看 Cookie 获取步骤。');
      process.exit(1);
    }

    client = new WereadClient(cookie);
    await client.warmUp();

    try {
      shelfPayload = await client.getJson<RawWereadShelfPayload>('https://weread.qq.com/web/shelf/sync');
    } catch (error) {
      if (error instanceof WereadAuthError && options.allowExpired) {
        console.warn(`[weread] ${error.message} 已保留现有快照，未覆盖数据。`);
        return;
      }
      throw error;
    }
  }

  const rawBooks = shelfPayload.books ?? [];
  console.log(`[weread] 书架共获取 ${rawBooks.length} 本书籍`);

  const coverByBookId = new Map<string, string>();
  const highlightsByBookId = new Map<string, ReadingHighlight[]>();

  // Identify books with active progress/reading time for highlight sync
  const activeBookIds = new Set<string>();
  for (const prog of shelfPayload.bookProgress ?? []) {
    if (prog.bookId && ((prog.readingTime ?? 0) > 0 || (prog.progress ?? 0) > 0)) {
      activeBookIds.add(String(prog.bookId));
    }
  }
  for (const book of rawBooks) {
    if (book.bookId && (book.markedStatus === 4 || book.markedStatus === 1 || book.finishReading === 1)) {
      activeBookIds.add(String(book.bookId));
    }
  }

  for (const book of rawBooks) {
    const bookId = book.bookId ? String(book.bookId) : '';
    if (!bookId) continue;

    if (options.downloadCovers && !options.dryRun && book.cover) {
      const localPath = await downloadCoverToWebp(bookId, book.cover, options.forceCovers);
      if (localPath) coverByBookId.set(bookId, localPath);
    }

    if (client && options.fetchHighlights && activeBookIds.has(bookId)) {
      const highlights = await fetchBookHighlights(client, bookId);
      if (highlights.length > 0) {
        highlightsByBookId.set(bookId, highlights);
      }
      await sleep(250);
    }
  }

  const snapshot = normalizeWereadShelfPayload(shelfPayload, {
    syncedAt: new Date().toISOString().slice(0, 10),
    coverByBookId,
    highlightsByBookId,
  });

  const hours = Math.round((snapshot.totalReadingTimeSeconds / 3600) * 10) / 10;
  console.log(
    `[weread] 整理完成: ${snapshot.books.length} 本书 · 封面本地化 ${coverByBookId.size} 张 · 含划线笔记 ${highlightsByBookId.size} 本 · 累计阅读 ${hours} 小时`,
  );

  if (options.dryRun) {
    console.log('[weread] --dry-run 模式，未写入文件。');
    return;
  }

  mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true });
  writeFileSync(OUTPUT_JSON, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  console.log(`[weread] 已写入快照: ${path.relative(ROOT, OUTPUT_JSON)}`);
}

main().catch((error) => {
  console.error('[weread] 同步失败:', error instanceof Error ? error.message : error);
  process.exit(1);
});
