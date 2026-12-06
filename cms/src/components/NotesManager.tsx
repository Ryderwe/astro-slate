import { Icon } from '@iconify/react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

interface CMSNote {
  id: string;
  date: string;
  body: string;
  mood?: string;
  location?: string;
  tags: string[];
  images: Array<{ src: string; alt: string }>;
  pinned: boolean;
  draft: boolean;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function NotesManager() {
  const [notes, setNotes] = useState<CMSNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [content, setContent] = useState('');
  const [mood, setMood] = useState('');
  const [location, setLocation] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [pinned, setPinned] = useState(false);
  const [draft, setDraft] = useState(false);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/cms/notes');
      if (!res.ok) throw new Error('Failed to load notes');
      const data = (await res.json()) as { notes: CMSNote[] };
      setNotes(data.notes ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load notes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    const remaining = 9 - images.length;
    if (remaining <= 0) {
      toast.error('最多支持上传 9 张图片');
      return;
    }
    setUploading(true);
    try {
      const next: string[] = [];
      for (const file of [...fileList].slice(0, remaining)) {
        const dataUrl = await readFileAsDataUrl(file);
        const res = await fetch('/api/cms/notes/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl }),
        });
        if (!res.ok) throw new Error('Image upload failed');
        const result = (await res.json()) as { src: string };
        next.push(result.src);
      }
      setImages((prev) => [...prev, ...next].slice(0, 9));
      toast.success(`已上传 ${next.length} 张图片`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '图片上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!content.trim() && images.length === 0) {
      toast.error('请输入文字内容或上传图片');
      return;
    }
    setSubmitting(true);
    try {
      const tags = tagsInput
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch('/api/cms/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, mood, location, tags, images, pinned, draft }),
      });
      if (!res.ok) throw new Error('发布失败');
      setContent('');
      setMood('');
      setLocation('');
      setTagsInput('');
      setImages([]);
      setPinned(false);
      setDraft(false);
      toast.success('随手记已发布');
      await loadNotes();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '发布失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (noteId: string) => {
    const res = await fetch('/api/cms/notes/toggle-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteId }),
    });
    if (res.ok) {
      toast.success('置顶状态已更新');
      await loadNotes();
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!window.confirm(`确定删除 ${noteId} 吗？`)) return;
    const res = await fetch('/api/cms/notes/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ noteId }),
    });
    if (res.ok) {
      toast.success('已删除随手记');
      await loadNotes();
    }
  };

  return (
    <div className="space-y-6">
      {/* Moments-style Composer */}
      <form onSubmit={handlePublish} className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold text-base">
            <Icon icon="ri:chat-quote-line" className="size-5 text-primary" />
            发布新随手记
          </h2>
          <span className="text-muted-foreground text-xs">写入 src/content/notes/</span>
        </div>

        <textarea
          rows={4}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="记录此刻的想法、工作碎片或摘录（支持 Markdown）..."
          className="w-full rounded-lg border border-input bg-background p-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />

        <div className="grid grid-cols-3 gap-3 md:grid-cols-1">
          <input
            type="text"
            value={mood}
            onChange={(e) => setMood(e.target.value)}
            placeholder="心情 / 状态（如：专注）"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="地点（如：上海 · 静安）"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="标签（逗号分隔，如：工程,日常）"
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        {images.length > 0 && (
          <div className="grid max-w-md grid-cols-3 gap-2">
            {images.map((src, idx) => (
              <div key={src} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-muted">
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                  aria-label="移除图片"
                >
                  <Icon icon="ri:close-line" className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted">
              <Icon
                icon={uploading ? 'ri:loader-4-line' : 'ri:image-add-line'}
                className={uploading ? 'size-4 animate-spin' : 'size-4'}
              />
              <span>{uploading ? '处理中...' : `添加图片 (${images.length}/9)`}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={uploading || images.length >= 9}
                onChange={(e) => {
                  void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-muted-foreground text-xs">
              <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
              置顶
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-muted-foreground text-xs">
              <input type="checkbox" checked={draft} onChange={(e) => setDraft(e.target.checked)} />
              草稿
            </label>
          </div>

          <Button type="submit" size="sm" disabled={submitting || uploading}>
            <Icon icon="ri:send-plane-2-line" className="mr-1.5 size-4" />
            {submitting ? '发布中...' : '发布随手记'}
          </Button>
        </div>
      </form>

      {/* Notes Feed */}
      <div className="space-y-3">
        <h3 className="font-medium text-muted-foreground text-sm">已发布随手记 ({notes.length})</h3>
        {loading ? (
          <div className="py-12 text-center text-muted-foreground text-sm">加载中...</div>
        ) : notes.length === 0 ? (
          <div className="rounded-xl border border-border border-dashed py-12 text-center text-muted-foreground text-sm">
            暂无随手记，使用上方表单发布第一条动态吧
          </div>
        ) : (
          notes.map((note) => (
            <article key={note.id} className="space-y-2 rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-muted-foreground">{note.date}</span>
                  {note.pinned && <span className="rounded bg-primary/10 px-1.5 py-0.5 font-medium text-primary">置顶</span>}
                  {note.draft && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-600">草稿</span>}
                  {note.mood && <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">{note.mood}</span>}
                  {note.location && <span className="text-muted-foreground">· {note.location}</span>}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => handleTogglePin(note.id)}>
                    <Icon icon={note.pinned ? 'ri:unpin-line' : 'ri:pushpin-2-line'} className="size-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(note.id)}>
                    <Icon icon="ri:delete-bin-line" className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{note.body}</p>
              {note.images.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {note.images.map((img) => (
                    <img
                      key={img.src}
                      src={img.src}
                      alt={img.alt}
                      className="size-16 rounded border border-border object-cover"
                    />
                  ))}
                </div>
              )}
              {note.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {note.tags.map((tag) => (
                    <span key={tag} className="rounded bg-muted px-2 py-0.5 text-muted-foreground text-xs">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
