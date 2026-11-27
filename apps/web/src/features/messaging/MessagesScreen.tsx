import { PersonLink } from '@/components/PersonLink';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IconArrowLeft, IconMessageCircle, IconMessages, IconSend } from '@tabler/icons-react';
import { Avatar, Card, EmptyState, Input, SkeletonList } from '@/components/ui';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/timeAgo';
import { useAuthStore } from '@/stores/useAuthStore';
import { useConversationsQuery, useMessagesQuery, useSendMessageMutation } from './messagingApi';

/**
 * Module 9 (Messaging) from the SRS, implemented over plain HTTP with
 * short-interval polling rather than a socket — see notificationsApi.ts and
 * docs/planning/MVP_ROADMAP.md Stage 4 for why "reliable" doesn't require real-time.
 *
 * Desktop shows the conversation list and the open thread side by side; on
 * phones it's one or the other, with a back button in the thread.
 */
export function MessagesScreen() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: conversations = [], isLoading } = useConversationsQuery();
  const activeId = searchParams.get('c');

  return (
    <Card className="flex h-[calc(100dvh-196px)] min-h-[420px] overflow-hidden p-0 app:h-[calc(100dvh-112px)]">
      <div className={cn('w-full shrink-0 flex-col overflow-y-auto border-r border-line nav:w-[300px]', activeId ? 'hidden nav:flex' : 'flex')}>
        <div className="px-4 pb-2 pt-4">
          <h1 className="font-display text-[20px] font-extrabold text-ink">Messages</h1>
        </div>
        {isLoading ? (
          <SkeletonList count={3} />
        ) : conversations.length === 0 ? (
          <EmptyState icon={IconMessages}>No conversations yet. Message a connection from their profile or your Network.</EmptyState>
        ) : (
          <div className="stagger flex flex-col gap-0.5 px-2 pb-2">
            {conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSearchParams({ c: c.id })}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-3 rounded-[14px] border p-3 text-left transition',
                  activeId === c.id ? 'border-primary-tint bg-white shadow-glass' : 'border-transparent bg-transparent hover:bg-white/70',
                )}
              >
                <Avatar src={c.participant.avatar} alt="" size={42} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-display text-[14px] font-bold text-ink">{c.participant.name}</p>
                    {c.lastMessage && <span className="shrink-0 font-sans text-[11px] font-medium text-faint">{timeAgo(c.lastMessage.createdAt)}</span>}
                  </div>
                  <p className="truncate font-sans text-[12.5px] font-medium text-muted">{c.lastMessage?.text ?? 'No messages yet'}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div key={activeId ?? 'none'} className={cn('min-w-0 flex-1 animate-slide-in-right flex-col', activeId ? 'flex' : 'hidden nav:flex')}>
        {activeId ? (
          <Thread
            conversationId={activeId}
            participant={conversations.find((c) => c.id === activeId)?.participant}
            onBack={() => setSearchParams({})}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState icon={IconMessageCircle}>Pick a conversation to start chatting.</EmptyState>
          </div>
        )}
      </div>
    </Card>
  );
}

function Thread({
  conversationId,
  participant,
  onBack,
}: {
  conversationId: string;
  participant?: { id: string; name: string; avatar: string };
  onBack: () => void;
}) {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { data: messages = [] } = useMessagesQuery(conversationId);
  const sendMessage = useSendMessageMutation(conversationId);
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setText('');
  }, [conversationId]);

  const orderedMessages = [...messages].reverse();
  const lastId = orderedMessages[orderedMessages.length - 1]?.id;
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [lastId, conversationId]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMessage.mutate(trimmed, { onSuccess: () => setText('') });
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b border-line bg-white/50 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to conversations"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-none bg-transparent text-ink hover:bg-primary-tint/60 nav:hidden"
        >
          <IconArrowLeft size={20} stroke={1.8} aria-hidden />
        </button>
        {participant && (
          <>
            <PersonLink userId={participant.id}><Avatar src={participant.avatar} alt="" size={38} /></PersonLink>
            <p className="truncate font-display text-[15px] font-bold text-ink"><PersonLink userId={participant.id}>{participant.name}</PersonLink></p>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-5">
        {orderedMessages.length === 0 ? (
          <EmptyState icon={IconMessageCircle}>No messages yet. Say hello.</EmptyState>
        ) : (
          orderedMessages.map((m, i) => {
            const isMine = m.sender.id === currentUserId;
            const isNewest = i === orderedMessages.length - 1;
            return (
              <div key={m.id} className={cn('flex flex-col', isMine ? 'items-end' : 'items-start', isNewest && 'animate-fade-up')}>
                <div
                  className={cn(
                    'max-w-[78%] whitespace-pre-wrap break-words px-3.5 py-2.5 font-sans text-[14px] leading-snug',
                    isMine ? 'btn-primary rounded-[18px_6px_18px_18px]' : 'rounded-[6px_18px_18px_18px] border border-white/90 bg-white/90 text-ink shadow-glass',
                  )}
                >
                  {m.text}
                </div>
                <span className="mt-1 px-1 font-sans text-[11px] font-medium text-faint">{timeAgo(m.createdAt)}</span>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-line bg-white/50 p-3">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a message…"
          aria-label="Message"
          className="flex-1 rounded-full py-2.5"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={sendMessage.isPending || !text.trim()}
          className="btn-primary flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-none disabled:cursor-default disabled:opacity-50"
        >
          <IconSend size={19} stroke={1.9} aria-hidden />
        </button>
      </form>
    </>
  );
}
