'use client';

import { useRouter } from 'next/navigation';
import { CornerDownLeft, Search, User } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { cn } from '@/lib/cn';
import { ALL_NAV } from './nav';

export interface SearchHit {
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

interface Item {
  key: string;
  title: string;
  subtitle: string;
  href: string;
  kind: 'nav' | 'participant';
}

/** Mount only while open: the state then starts fresh on every open. */
export function CommandPalette({
  onClose,
  search,
}: {
  onClose: () => void;
  search?: (q: string) => Promise<SearchHit[]>;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [index, setIndex] = useState(0);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!search || q.trim().length < 2) return;
    const term = q.trim();
    const t = setTimeout(() => {
      startTransition(async () => setHits(await search(term)));
    }, 140);
    return () => clearTimeout(t);
  }, [q, search]);

  const items: Item[] = useMemo(() => {
    const term = q.trim().toLowerCase();
    const nav = ALL_NAV.filter((n) => !term || n.label.toLowerCase().includes(term) || n.description.toLowerCase().includes(term)).map(
      (n): Item => ({ key: n.href, title: n.label, subtitle: n.description, href: n.href, kind: 'nav' }),
    );
    const people = (term.length >= 2 ? hits : []).map((h): Item => ({ key: h.id, title: h.title, subtitle: h.subtitle, href: h.href, kind: 'participant' }));
    return [...people, ...nav];
  }, [q, hits]);

  const go = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    router.push(item.href);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-bg/60 px-4 pt-[12vh] backdrop-blur-sm animate-fade" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-line-strong bg-surface shadow-lift animate-rise"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-5">
          <Search className="size-4 text-ink-3" />
          <input
            ref={inputRef}
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setIndex((i) => Math.min(i + 1, items.length - 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setIndex((i) => Math.max(i - 1, 0));
              }
              if (e.key === 'Enter') go(items[index]);
            }}
            placeholder="Search participants by name or NDIS number, or jump to a page"
            className="h-14 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-3"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[index] ? `palette-${items[index].key}` : undefined}
          />
        </div>
        <ul id="palette-list" role="listbox" className="scrollbar-thin max-h-[52vh] overflow-y-auto p-2">
          {items.length === 0 ? <li className="px-3 py-8 text-center text-sm text-ink-3">No matches for “{q}”.</li> : null}
          {items.map((item, i) => (
            <li
              key={item.key}
              id={`palette-${item.key}`}
              role="option"
              aria-selected={i === index}
              onMouseEnter={() => setIndex(i)}
              onClick={() => go(item)}
              className={cn('flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5', i === index ? 'bg-surface-3/70' : '')}
            >
              <span className="grid size-8 place-items-center rounded-full border border-line-strong bg-bg text-ink-3">
                {item.kind === 'participant' ? <User className="size-3.5" /> : <CornerDownLeft className="size-3.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] text-ink">{item.title}</span>
                <span className="block truncate text-[12px] text-ink-3">{item.subtitle}</span>
              </span>
              {item.kind === 'participant' ? <span className="eyebrow">Participant</span> : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
