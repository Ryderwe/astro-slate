import { useTranslation } from '@hooks/useTranslation';
import { type CommandGroup, type CommandItem, filterCommands, groupCommands } from '@lib/command-palette';
import { editorConfig } from '@lib/config/site';
import { cn } from '@lib/utils';
import { closeModal } from '@store/modal';
import { type RefObject, useCallback, useEffect, useMemo, useState } from 'react';
import { getAlternateUrl, getLocaleLabel, isI18nEnabled, localeList, localizedPath } from '@/i18n';

interface CommandPaletteSectionProps {
  dialogRef: RefObject<HTMLDivElement | null>;
}

const GROUP_LABEL_KEYS: Record<CommandGroup, 'command.group.navigation' | 'command.group.actions' | 'command.group.language'> =
  {
    navigation: 'command.group.navigation',
    actions: 'command.group.actions',
    language: 'command.group.language',
  };

function applyThemeToggle(): 'dark' | 'light' {
  const root = document.documentElement;
  const nextDark = !root.classList.contains('dark');
  const nextTheme = nextDark ? 'dark' : 'light';
  root.classList.toggle('dark', nextDark);
  root.dataset.theme = nextTheme;
  localStorage.setItem('theme', nextTheme);
  return nextTheme;
}

export default function CommandPaletteSection({ dialogRef }: CommandPaletteSectionProps) {
  const { t, locale } = useTranslation();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const commands = useMemo<CommandItem[]>(() => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    const navItems: CommandItem[] = [
      {
        id: 'home',
        group: 'navigation',
        label: t('nav.home'),
        hint: '/',
        keywords: ['home', 'index', '首页'],
        href: localizedPath('/', locale),
      },
      {
        id: 'notes',
        group: 'navigation',
        label: t('nav.notes'),
        hint: '/notes',
        keywords: ['notes', 'moments', '随手记', '动态'],
        href: localizedPath('/notes', locale),
      },
      {
        id: 'projects',
        group: 'navigation',
        label: t('nav.projects'),
        hint: '/projects',
        keywords: ['projects', 'portfolio', '项目', '作品集'],
        href: localizedPath('/projects', locale),
      },
      {
        id: 'reading',
        group: 'navigation',
        label: t('nav.reading'),
        hint: '/reading',
        keywords: ['reading', 'books', 'movies', '书影', '阅读'],
        href: localizedPath('/reading', locale),
      },
      {
        id: 'archives',
        group: 'navigation',
        label: t('nav.archives'),
        hint: '/archives',
        keywords: ['archives', 'timeline', '归档'],
        href: localizedPath('/archives', locale),
      },
      {
        id: 'categories',
        group: 'navigation',
        label: t('nav.categories'),
        hint: '/categories',
        keywords: ['categories', '分类'],
        href: localizedPath('/categories', locale),
      },
      {
        id: 'tags',
        group: 'navigation',
        label: t('nav.tags'),
        hint: '/tags',
        keywords: ['tags', '标签'],
        href: localizedPath('/tags', locale),
      },
      {
        id: 'now',
        group: 'navigation',
        label: t('nav.now'),
        hint: '/now',
        keywords: ['now', 'status', '近况'],
        href: localizedPath('/now', locale),
      },
      {
        id: 'uses',
        group: 'navigation',
        label: t('nav.uses'),
        hint: '/uses',
        keywords: ['uses', 'gear', 'tools', '装备', '工具'],
        href: localizedPath('/uses', locale),
      },
    ];

    if (editorConfig.enabled) {
      navItems.push({
        id: 'editor',
        group: 'navigation',
        label: t('nav.editor'),
        hint: '/editor',
        keywords: ['editor', 'write', 'markdown', '写作室'],
        href: '/editor/',
      });
    }

    const actionItems: CommandItem[] = [
      {
        id: 'toggle-theme',
        group: 'actions',
        label: t('command.toggleTheme'),
        hint: 'Theme',
        keywords: ['theme', 'dark', 'light', 'mode', '主题', '深色', '浅色'],
        action: 'toggle-theme',
      },
      {
        id: 'copy-url',
        group: 'actions',
        label: t('command.copyUrl'),
        hint: 'URL',
        keywords: ['copy', 'link', 'url', 'share', '复制', '链接'],
        action: 'copy-url',
      },
      {
        id: 'scroll-top',
        group: 'actions',
        label: t('command.scrollTop'),
        hint: 'Top',
        keywords: ['top', 'scroll', 'up', '顶部', '返回'],
        action: 'scroll-top',
      },
    ];

    const languageItems: CommandItem[] = isI18nEnabled
      ? localeList
          .filter((code) => code !== locale)
          .map((code) => ({
            id: `lang-${code}`,
            group: 'language' as const,
            label: getLocaleLabel(code),
            hint: code.toUpperCase(),
            keywords: ['language', 'lang', 'locale', '语言', code, getLocaleLabel(code)],
            href: getAlternateUrl(pathname, code),
          }))
      : [];

    return [...navItems, ...actionItems, ...languageItems];
  }, [locale, t]);

  const isCommandMode = query.trim() === '' || query.trim().startsWith('>');
  const visibleCommands = useMemo(() => {
    const matched = filterCommands(commands, query);
    return isCommandMode ? matched : matched.slice(0, 4);
  }, [commands, query, isCommandMode]);

  const grouped = useMemo(() => groupCommands(visibleCommands), [visibleCommands]);

  const executeCommand = useCallback(
    (item: CommandItem) => {
      closeModal();
      if (item.href) {
        window.location.assign(item.href);
        return;
      }
      if (item.action === 'toggle-theme') {
        applyThemeToggle();
        void import('sonner').then(({ toast }) => toast.success(t('command.themeSwitched'))).catch(() => {});
        return;
      }
      if (item.action === 'copy-url') {
        void navigator.clipboard
          ?.writeText(window.location.href)
          .then(() => import('sonner').then(({ toast }) => toast.success(t('command.urlCopied'))))
          .catch(() => {});
        return;
      }
      if (item.action === 'scroll-top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [t],
  );

  // Sync live query from the portal'd Pagefind input & support Arrow/Enter navigation in command mode
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleInput = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.classList.contains('pf-searchbox-input')) {
        setQuery((target as HTMLInputElement).value ?? '');
        setActiveIndex(0);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isCommandMode || visibleCommands.length === 0) return;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % visibleCommands.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) => (prev - 1 + visibleCommands.length) % visibleCommands.length);
      } else if (event.key === 'Enter') {
        const selected = visibleCommands[activeIndex];
        if (selected) {
          event.preventDefault();
          executeCommand(selected);
        }
      }
    };

    dialog.addEventListener('input', handleInput, true);
    dialog.addEventListener('keydown', handleKeyDown, true);
    return () => {
      dialog.removeEventListener('input', handleInput, true);
      dialog.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [dialogRef, isCommandMode, visibleCommands, activeIndex, executeCommand]);

  if (visibleCommands.length === 0) return null;

  let runningIndex = -1;

  return (
    <div className="max-h-[48dvh] overflow-y-auto border-foreground/6 border-t px-3 py-2.5">
      {grouped.map(({ group, items }) => (
        <div key={group} className="mb-2 last:mb-0">
          <div className="px-2.5 py-1 font-medium text-[11px] text-muted-foreground/80 uppercase tracking-wide">
            {t(GROUP_LABEL_KEYS[group])}
          </div>
          <div className="space-y-0.5" role="listbox" aria-label={t(GROUP_LABEL_KEYS[group])}>
            {items.map((item) => {
              runningIndex += 1;
              const currentIndex = runningIndex;
              const isActive = isCommandMode && currentIndex === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseEnter={() => setActiveIndex(currentIndex)}
                  onClick={() => executeCommand(item)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors duration-150',
                    isActive
                      ? 'bg-primary/12 font-medium text-primary'
                      : 'text-foreground/85 hover:bg-foreground/5 hover:text-foreground',
                  )}
                >
                  <span className="truncate">{item.label}</span>
                  {item.hint && (
                    <span className="ml-3 shrink-0 font-mono text-[11px] text-muted-foreground/80">{item.hint}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
