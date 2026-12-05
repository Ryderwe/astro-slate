import type { APIContext } from 'astro';
import { getLocaleStaticPaths } from '../../_shared/utils';
import { buildNotesRssResponse } from '../../notes/rss.xml';

export const getStaticPaths = getLocaleStaticPaths;

export async function GET(context: APIContext) {
  const locale = (context.props as { locale: string }).locale;
  return buildNotesRssResponse(context, locale);
}
