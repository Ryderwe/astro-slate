import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBlogPostingJsonLd, buildWebsiteJsonLd, toOpenGraphLocale } from './structured-data';

test('toOpenGraphLocale maps common locale codes cleanly', () => {
  assert.equal(toOpenGraphLocale('zh'), 'zh_CN');
  assert.equal(toOpenGraphLocale('zh-CN'), 'zh_CN');
  assert.equal(toOpenGraphLocale('en'), 'en_US');
  assert.equal(toOpenGraphLocale('ja'), 'ja_JP');
  assert.equal(toOpenGraphLocale('ko'), 'ko_KR');
  assert.equal(toOpenGraphLocale('fr-FR'), 'fr_FR');
});

test('buildWebsiteJsonLd emits linked WebSite and Person nodes and filters non-HTTP sameAs links', () => {
  const graph = buildWebsiteJsonLd({
    siteUrl: 'https://example.com',
    siteName: 'TechLog',
    description: 'Engineering notes and daily observations',
    inLanguage: 'zh-CN',
    authorName: 'Author',
    authorImage: 'https://example.com/img/avatar.webp',
    sameAs: ['https://github.com/example', 'mailto:author@example.com', '/rss.xml'],
  });

  assert.equal(graph['@context'], 'https://schema.org');
  assert.equal(graph['@graph'].length, 2);
  const [website, person] = graph['@graph'];
  assert.equal(website['@type'], 'WebSite');
  assert.equal(website.url, 'https://example.com/');
  assert.equal(website.inLanguage, 'zh-CN');
  assert.deepEqual(website.publisher, { '@id': 'https://example.com/#person' });

  assert.equal(person['@type'], 'Person');
  assert.deepEqual(person.sameAs, ['https://github.com/example']);
});

test('buildBlogPostingJsonLd includes publisher, WebPage mainEntityOfPage, section, and wordCount', () => {
  const schema = buildBlogPostingJsonLd({
    headline: 'Building an Astro Theme',
    description: 'Notes on static site architecture and SEO',
    url: 'https://example.com/post/building-an-astro-theme/',
    siteUrl: 'https://example.com/',
    inLanguage: 'en',
    authorName: 'Author',
    authorImage: 'https://example.com/img/avatar.webp',
    datePublished: '2026-06-01T12:00:00Z',
    dateModified: '2026-06-02T08:00:00Z',
    image: 'https://example.com/og/building-an-astro-theme.png',
    keywords: ['Astro', 'SEO'],
    articleSection: 'Engineering',
    wordCount: 1500,
  });

  assert.equal(schema['@type'], 'BlogPosting');
  assert.deepEqual(schema.mainEntityOfPage, {
    '@type': 'WebPage',
    '@id': 'https://example.com/post/building-an-astro-theme/',
  });
  assert.equal(schema.articleSection, 'Engineering');
  assert.equal(schema.wordCount, 1500);
  assert.equal(schema.publisher.name, 'Author');
  assert.equal(schema.dateModified, '2026-06-02T08:00:00Z');
});
