/**
 * Pure builders for Schema.org JSON-LD structured data and Open Graph locale tags.
 */

export interface WebsiteJsonLdInput {
  siteUrl: string;
  siteName: string;
  description?: string;
  inLanguage: string;
  authorName: string;
  authorImage?: string;
  sameAs?: string[];
}

export interface BlogPostingJsonLdInput {
  headline: string;
  description: string;
  url: string;
  siteUrl: string;
  inLanguage: string;
  authorName: string;
  authorImage?: string;
  datePublished: string;
  dateModified?: string;
  image?: string;
  keywords?: string[];
  articleSection?: string;
  wordCount?: number;
}

function normalizeBaseUrl(url: string): string {
  return url.endsWith('/') ? url : `${url}/`;
}

/**
 * Convert a BCP-47 language tag (e.g. `zh-CN`, `zh`, `en`) to Open Graph locale format (`zh_CN`, `en_US`).
 */
export function toOpenGraphLocale(locale: string): string {
  const normalized = locale.trim().toLowerCase();
  if (normalized === 'zh' || normalized === 'zh-cn') return 'zh_CN';
  if (normalized === 'zh-tw' || normalized === 'zh-hant') return 'zh_TW';
  if (normalized === 'en') return 'en_US';
  if (normalized === 'ja') return 'ja_JP';
  if (normalized === 'ko') return 'ko_KR';
  return locale.replace('-', '_');
}

/**
 * Build a Schema.org `@graph` containing `WebSite` and `Person` entities for the site homepage.
 */
export function buildWebsiteJsonLd(input: WebsiteJsonLdInput) {
  const baseUrl = normalizeBaseUrl(input.siteUrl);
  const personId = `${baseUrl}#person`;
  const websiteId = `${baseUrl}#website`;
  const cleanSameAs = (input.sameAs ?? []).filter((link) => /^https?:\/\//i.test(link));

  const websiteNode = {
    '@type': 'WebSite' as const,
    '@id': websiteId,
    url: baseUrl,
    name: input.siteName,
    ...(input.description ? { description: input.description } : {}),
    inLanguage: input.inLanguage,
    publisher: { '@id': personId },
  };
  const personNode = {
    '@type': 'Person' as const,
    '@id': personId,
    name: input.authorName,
    url: baseUrl,
    ...(input.authorImage ? { image: input.authorImage } : {}),
    ...(cleanSameAs.length > 0 ? { sameAs: cleanSameAs } : {}),
  };

  return {
    '@context': 'https://schema.org' as const,
    '@graph': [websiteNode, personNode] as [typeof websiteNode, typeof personNode],
  };
}

/**
 * Build a Schema.org `BlogPosting` entity for individual articles.
 */
export function buildBlogPostingJsonLd(input: BlogPostingJsonLdInput) {
  const baseUrl = normalizeBaseUrl(input.siteUrl);
  const personId = `${baseUrl}#person`;
  const author = {
    '@type': 'Person',
    '@id': personId,
    name: input.authorName,
    url: baseUrl,
    ...(input.authorImage ? { image: input.authorImage } : {}),
  };

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: input.headline,
    description: input.description,
    url: input.url,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': input.url,
    },
    inLanguage: input.inLanguage,
    ...(input.keywords?.length ? { keywords: input.keywords } : {}),
    ...(input.articleSection ? { articleSection: input.articleSection } : {}),
    ...(typeof input.wordCount === 'number' && input.wordCount > 0 ? { wordCount: input.wordCount } : {}),
    author,
    publisher: author,
    datePublished: input.datePublished,
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
    ...(input.image ? { image: input.image } : {}),
  };
}
