import assert from 'node:assert/strict';
import test from 'node:test';
import { extractFirstImageFromMarkdown, resolvePostCover } from './post-cover';

test('extractFirstImageFromMarkdown extracts inline Markdown images including ones followed by footnote refs', () => {
  const md = `
# Heading

Intro text.

![演示图](/images/posts/demo/first.webp)[1]
![第二张](/images/posts/demo/second.webp)
`;
  assert.equal(extractFirstImageFromMarkdown(md), '/images/posts/demo/first.webp');
});

test('extractFirstImageFromMarkdown ignores fenced code, inline code, HTML comments, and encrypted blocks', () => {
  const md = `
\`\`\`dart
final boardSong = _onlineSongList![index];
// ![fake](/images/fake-code.png)
\`\`\`

Inline \`![inline-fake](/images/inline.png)\` and <!-- ![comment-fake](/images/comment.png) -->

:::encrypted
![secret](/images/secret.png)
:::

![真实首图](/images/posts/real.webp "with title")
`;
  assert.equal(extractFirstImageFromMarkdown(md), '/images/posts/real.webp');
});

test('extractFirstImageFromMarkdown picks earliest image across Markdown, reference, and HTML img', () => {
  const md = `
<figure><img alt="hero" src="/images/html-first.png" /></figure>

![md-second][pic]

[pic]: /images/ref-second.webp
`;
  assert.equal(extractFirstImageFromMarkdown(md), '/images/html-first.png');
});

test('extractFirstImageFromMarkdown supports reference-style images and rejects data/javascript URIs', () => {
  const md = `
![bad](data:image/png;base64,AAAA)
![ref][cover-img]

[cover-img]: https://example.com/photo.jpg
`;
  assert.equal(extractFirstImageFromMarkdown(md), 'https://example.com/photo.jpg');
});

test('resolvePostCover prefers explicit frontmatter cover and skips password-protected posts', () => {
  assert.equal(
    resolvePostCover({
      data: { cover: '/images/custom-cover.webp' },
      body: '![body](/images/body.webp)',
    }),
    '/images/custom-cover.webp',
  );

  assert.equal(
    resolvePostCover({
      data: { password: 'secret' },
      body: '![private](/images/private.webp)',
    }),
    undefined,
  );

  assert.equal(
    resolvePostCover({
      data: {},
      body: '![auto](/images/auto.webp)',
    }),
    '/images/auto.webp',
  );
});
