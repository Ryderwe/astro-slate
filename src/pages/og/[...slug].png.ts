import { siteConfig } from '@lib/config/site';
import { getCategoryArr, getPostDescription, getPostSlug, getSortedPosts } from '@lib/content';
import { displayDate } from '@lib/date';
import { buildOgCardSvg } from '@lib/seo/og-card';
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { defaultLocale } from '@/i18n';
import type { BlogPost } from '@/types/blog';

export async function getStaticPaths() {
  const posts = await getSortedPosts(defaultLocale);
  const seen = new Set<string>();
  const paths: Array<{ params: { slug: string }; props: { post: BlogPost } }> = [];

  for (const post of posts) {
    const slug = getPostSlug(post);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    paths.push({
      params: { slug },
      props: { post },
    });
  }

  return paths;
}

export const GET: APIRoute = async ({ props }) => {
  const { post } = props as { post: BlogPost };
  const categoryArr = getCategoryArr(post.data.categories?.[0]);
  const category = categoryArr?.[categoryArr.length - 1];
  const siteHost = (() => {
    try {
      return new URL(siteConfig.site).hostname;
    } catch {
      return undefined;
    }
  })();

  const svg = buildOgCardSvg({
    title: post.data.title,
    subtitle: post.data.password ? undefined : getPostDescription(post, defaultLocale),
    category,
    date: displayDate.date(post.data.date),
    siteName: siteConfig.title,
    siteHost,
    tags: post.data.tags,
  });

  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
