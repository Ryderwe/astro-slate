import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { buildNoteFilename, formatLocalDateTime, parseNoteCliArgs, serializeNoteMarkdown } from './lib/note-cli';

const PROJECT_ROOT = process.cwd();
const NOTES_DIR = path.join(PROJECT_ROOT, 'src', 'content', 'notes');
const NOTES_IMG_DIR = path.join(PROJECT_ROOT, 'public', 'img', 'notes');

function printHelp() {
  console.log(`
随手记快捷发布 CLI

用法:
  pnpm note "正文内容" [选项]

选项:
  -m, --mood <文本>         心情/状态标签（如：专注、灵感、散步）
  -l, --location <文本>     地点（如：上海 · 静安）
  -t, --tags <a,b>          标签列表（逗号分隔）
  -i, --images <p1,p2>      配图列表（最多 9 张；本地文件自动转为 WebP 复制至 public/img/notes/）
      --link <url>          附加转发链接卡片地址
      --link-title <文本>   附加链接卡片标题
  -p, --pinned              置顶此条动态
  -d, --draft               标记为草稿（仅开发环境可见）
      --slug <slug>         自定义文件名后缀
      --date <时间>         自定义时间（如 "2026-12-06 10:00:00"）
  -h, --help                显示帮助
`);
}

async function resolveImages(rawImages: string[], stamp: string): Promise<string[]> {
  const resolved: string[] = [];
  for (let i = 0; i < rawImages.length; i += 1) {
    const item = rawImages[i];
    if (/^https?:\/\//i.test(item) || item.startsWith('/')) {
      resolved.push(item);
      continue;
    }
    const absPath = path.resolve(PROJECT_ROOT, item);
    if (!fs.existsSync(absPath)) {
      console.warn(`[note] 跳过不存在的本地图片: ${item}`);
      continue;
    }
    fs.mkdirSync(NOTES_IMG_DIR, { recursive: true });
    const outName = `${stamp}-${i + 1}.webp`;
    const outPath = path.join(NOTES_IMG_DIR, outName);
    await sharp(absPath)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(outPath);
    resolved.push(`/img/notes/${outName}`);
  }
  return resolved;
}

async function main() {
  const parsed = parseNoteCliArgs(process.argv.slice(2));
  if (parsed.help || (!parsed.text && parsed.images.length === 0)) {
    printHelp();
    process.exit(parsed.help ? 0 : 1);
  }

  const now = new Date();
  const filename = buildNoteFilename(now, parsed.slug);
  const stamp = filename.replace(/\.md$/, '');
  const images = await resolveImages(parsed.images, stamp);

  const markdown = serializeNoteMarkdown(
    {
      date: parsed.date ?? formatLocalDateTime(now),
      mood: parsed.mood,
      location: parsed.location,
      pinned: parsed.pinned || undefined,
      draft: parsed.draft || undefined,
      tags: parsed.tags.length ? parsed.tags : undefined,
      images: images.length ? images : undefined,
      link: parsed.link ? { url: parsed.link, title: parsed.linkTitle } : undefined,
    },
    parsed.text,
  );

  fs.mkdirSync(NOTES_DIR, { recursive: true });
  const targetPath = path.join(NOTES_DIR, filename);
  fs.writeFileSync(targetPath, markdown, 'utf-8');
  console.log(`✓ 已创建随手记: ${path.relative(PROJECT_ROOT, targetPath)}`);
  if (images.length) console.log(`  配图 (${images.length}): ${images.join(', ')}`);
}

main().catch((error) => {
  console.error('[note] 创建失败:', error);
  process.exit(1);
});
