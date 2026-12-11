'use client';

import { useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { ArrowUp, Bot, ChevronDown, Loader2, Wrench } from 'lucide-react';
import { askAgent, type AgentReply } from '@/server/ai/agent/actions';
import { cn } from '@/lib/cn';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  trace?: AgentReply['trace'];
  records?: AgentReply['records'];
  provider?: string;
  model?: string;
  note?: string;
}

const SUGGESTIONS = [
  'Whose plans end in the next 60 days with more than a third of their therapy budget unspent?',
  'Who is on track to run out of funding before their plan ends?',
  'Any open safety risks across the practice?',
  'Show Maya’s Barthel trend',
  'Which of my notes are overdue?',
];

/** Minimal, safe rendering: **bold** and "- " bullets only. No HTML is ever injected. */
function Rich({ text }: { text: string }) {
  const lines = text.split('\n');
  const bold = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') && part.endsWith('**') ? <strong key={i} className="font-medium text-ink">{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>));
  const out: React.ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) out.push(<ul key={`u${out.length}`} className="my-2 space-y-1.5 pl-1">{bullets.map((b, i) => <li key={i} className="flex gap-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-ink-3" /><span>{bold(b)}</span></li>)}</ul>);
    bullets = [];
  };
  for (const l of lines) {
    if (/^\s*[-•]\s+/.test(l)) bullets.push(l.replace(/^\s*[-•]\s+/, ''));
    else {
      flush();
      if (l.trim()) out.push(<p key={`p${out.length}`} className="my-1.5">{bold(l)}</p>);
    }
  }
  flush();
  return <>{out}</>;
}

export function AgentChat({ threadId: initialThread, initial, providerLabel }: { threadId: string | null; initial: ChatMessage[]; providerLabel: string }) {
  const [threadId, setThreadId] = useState(initialThread);
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  const send = (text: string) => {
    const message = text.trim();
    if (!message || pending) return;
    setDraft('');
    setError(null);
    setMessages((m) => [...m, { role: 'user', content: message }]);
    start(async () => {
      const res = await askAgent({ threadId, message });
      if (!res.ok) {
        setError(res.error ?? 'Something went wrong.');
        return;
      }
      if (!threadId && res.threadId) {
        setThreadId(res.threadId);
        // Update the URL without a server round trip, so the conversation is not remounted.
        window.history.replaceState(null, '', `/app/agent?thread=${res.threadId}`);
      }
      setMessages((m) => [...m, { role: 'assistant', content: res.answer ?? '', trace: res.trace, records: res.records, provider: res.provider, model: res.model, note: res.note }]);
      requestAnimationFrame(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }));
    });
  };

  return (
    <div className="flex min-h-[calc(100dvh-14rem)] flex-col rounded-2xl border border-hair bg-white/[0.03]">
      <div className="flex-1 space-y-6 p-5 md:p-7" aria-live="polite">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-xl py-10 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-full glass-active text-white">
              <Bot className="size-5" />
            </div>
            <h2 className="display mt-4 text-[26px]">Ask about your caseload</h2>
            <p className="mt-2 text-[13.5px] text-ink-2">Answers come from read-only tools over your practice’s records. Every answer shows which tools ran and which records were read.</p>
            <div className="mt-6 flex flex-col gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-2xl border border-hair bg-white/[0.035] px-4 py-2.5 text-left text-[13.5px] text-ink-2 transition-colors hover:border-hair-strong hover:text-ink">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="ml-auto max-w-[80%] rounded-2xl rounded-br-sm glass-active px-4 py-3 text-[14px] text-white">
              {m.content}
            </div>
          ) : (
            <div key={i} className="max-w-[88%] space-y-2">
              {m.trace?.length ? (
                <details className="group text-[12px] text-ink-3">
                  <summary className="flex cursor-pointer list-none items-center gap-1.5 hover:text-ink-2">
                    <Wrench className="size-3.5" /> {m.trace.length} tool call{m.trace.length === 1 ? '' : 's'} · {m.provider === 'offline' ? 'offline assistant' : m.model}
                    <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" />
                  </summary>
                  <ul className="mt-2 space-y-1 border-l border-hair pl-3">
                    {m.trace.map((t, j) => (
                      <li key={j} className="numeric">
                        <span className="text-positive">●</span> {t.tool}({Object.entries(t.input).filter(([, v]) => v !== '').map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')}) → {t.summary}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
              <div className="rounded-2xl rounded-bl-sm border border-hair bg-white/[0.03] px-4 py-3 text-[14px] leading-relaxed text-ink-2">
                <Rich text={m.content} />
                {m.records?.length ? (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-hair pt-3">
                    {m.records.map((r) => (
                      <Link key={r.id} href={`/app/participants/${r.id}`} className="rounded border border-hair-strong bg-white/[0.03] px-1.5 py-0.5 text-[11.5px] text-ink-2 hover:border-accent hover:text-accent">
                        ↗ {r.name}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
              {m.note ? <p className="text-[12px] text-caution">{m.note}</p> : null}
            </div>
          ),
        )}
        {pending ? (
          <div className="flex items-center gap-2 text-[13px] text-ink-3">
            <Loader2 className="size-4 animate-spin" /> Reading the caseload…
          </div>
        ) : null}
        {error ? <p className="text-[13px] text-danger">{error}</p> : null}
        <div ref={endRef} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
        className="sticky bottom-0 border-t border-hair bg-white/[0.03] p-3 backdrop-blur"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-hair-strong bg-white/[0.035] p-2 focus-within:border-sky/60 focus-within:ring-2 focus-within:ring-sky/25">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(draft);
              }
            }}
            rows={1}
            placeholder="Ask about plans, funding, risks, measures or notes…"
            aria-label="Message"
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-[14px] text-ink outline-none placeholder:text-ink-3"
          />
          <button type="submit" disabled={!draft.trim() || pending} aria-label="Send" className={cn('grid size-9 place-items-center rounded-full glass-cta text-white transition-opacity disabled:opacity-40')}>
            <ArrowUp className="size-4" />
          </button>
        </div>
        <p className="mt-1.5 px-1 text-[11px] text-ink-3">{providerLabel} · read-only · participants without AI consent are withheld from cloud models</p>
      </form>
    </div>
  );
}
