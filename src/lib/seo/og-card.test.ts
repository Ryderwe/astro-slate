import assert from 'node:assert/strict';
import test from 'node:test';
import { buildOgCardSvg, escapeXml, getPostOgImagePath, OG_CARD_HEIGHT, OG_CARD_WIDTH, wrapOgTitle } from './og-card';

test('escapeXml escapes special XML characters safely', () => {
  assert.equal(escapeXml(`A & B <tag> "quote" 'single'`), 'A &amp; B &lt;tag&gt; &quot;quote&quot; &apos;single&apos;');
});

test('wrapOgTitle wraps mixed CJK and English titles cleanly within line limits', () => {
  const short = wrapOgTitle('Astro 博客架构实践', 28, 3);
  assert.deepEqual(short, ['Astro 博客架构实践']);

  const long = wrapOgTitle('深入理解现代静态站点生成与边缘缓存架构设计中的性能优化工程实践指南', 24, 2);
  assert.equal(long.length, 2);
  assert.ok(long[1].endsWith('…'));
});

test('getPostOgImagePath encodes nested or CJK slugs cleanly', () => {
  assert.equal(getPostOgImagePath('astro-koharu-guide'), '/og/astro-koharu-guide.png');
  assert.equal(getPostOgImagePath('notes/工程实践'), '/og/notes/%E5%B7%A5%E7%A8%8B%E5%AE%9E%E8%B7%B5.png');
});

test('buildOgCardSvg generates a valid 1200x630 SVG with escaped content', () => {
  const svg = buildOgCardSvg({
    title: 'TS <Generics> & Astro',
    subtitle: 'Clean architecture notes',
    category: '前端',
    date: '2026-12-06',
    siteName: 'TechLog',
    siteHost: 'example.com',
    tags: ['Astro', 'TypeScript'],
  });
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes(`width="${OG_CARD_WIDTH}" height="${OG_CARD_HEIGHT}"`));
  assert.ok(svg.includes('TS &lt;Generics&gt; &amp; Astro'));
  assert.ok(svg.includes('TechLog'));
  assert.ok(svg.includes('example.com'));
  assert.ok(svg.includes('#Astro'));
});
