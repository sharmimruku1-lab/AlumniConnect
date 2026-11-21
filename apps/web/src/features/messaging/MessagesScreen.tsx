import { PersonLink } from '@/components/PersonLink';
import { type FormEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Avatar, Button, Card, EmptyState, Input } from '@/components/ui';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/timeAgo';
import { useAuthStore } from '@/stores/useAuthStore';
import { useConversationsQuery, useMessagesQuery, useSendMessageMutation } from './messagingApi';

/**
 * Module 9 (Messaging) from the SRS, implemented over plain HTTP with
 * short-interval polling rather than a socket — see notificationsApi.ts and
 * docs/planning/MVP_ROADMAP.md Stage 4 for why "reliable" doesn't require real-time.
 */
export function MessagesScreen() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: conversations = [], isLoading } = useConversationsQuery();
  const activeId = searchParams.get('c');

  return (
    <Card className="flex h-[calc(100vh-140px)] overflow-hidden p-0">
      <div className="w-[280px] shrink-0 overflow-y-auto border-r border-line">
        {isLoading ? (
          <EmptyState>Loading…</EmptyState>
        ) : conversations.length === 0 ? (
          <EmptyState>No conversations yet — message a connection from Network.</EmptyState>
        ) : (
          conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSearchParams({ c: c.id })}
              className={cn(
                'flex w-full cursor-pointer items-center gap-2.5 border-b border-line p-3.5 text-left',
                activeId === c.id ? 'bg-primary-tint' : 'hover:bg-canvas',
              )}
            >
              <Avatar src={c.participant.avatar} alt={c.participant.name} size={38} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-[13px] font-bold text-ink">{c.participant.name}</p>
                <p className="truncate font-sans text-xs font-medium text-muted">
                  {c.lastMessage?.text ?? 'No messages yet'}
                </p>
              </div>
            </button>
          ))
        )}
      </div>

      <div className="flex flex-1 flex-col">
        {activeId ? (
          <Thread conversationId={activeId} participant={conversations.find((c) => c.id === activeId)?.participant} />
        ) : (
          <EmptyState>Select a conversation to start chatting.</EmptyState>
        )}
      </div>
    </Card>
  );
}

function Thread({
  conversationId,
  participant,
}: {
  conversationId: string;
  participant?: { id: string; name: string; avatar: string };
}) {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { data: messages = [] } = useMessagesQuery(conversationId);
  const sendMessage = useSendMessageMutation(conversationId);
  const [text, setText] = useState('');

  useEffect(() => {
    setText('');
  }, [conversationId]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMessage.mutate(trimmed, { onSuccess: () => setText('') });
  }

  const orderedMessages = [...messages].reverse();

  return (
    <>
      {participant && (
        <div className="flex items-center gap-2.5 border-b border-line p-3.5">
          <PersonLink userId={participant.id}><Avatar src={participant.avatar} alt={participant.name} size={32} /></PersonLink>
          <p className="font-display text-[13.5px] font-bold text-ink"><PersonLink userId={participant.id}>{participant.name}</PersonLink></p>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-4">
        {orderedMessages.length === 0 ? (
          <EmptyState>Say hello 👋</EmptyState>
        ) : (
          orderedMessages.map((m) => {
            const isMine = m.sender.id === currentUserId;
            return (
              <div key={m.id} className={cn('flex flex-col', isMine ? 'items-end' : 'items-start')}>
                <div
                  className={cn(
                    'max-w-[70%] rounded-2xl px-3.5 py-2 font-sans text-[13px] font-medium',
                    isMine ? 'bg-primary text-white' : 'bg-canvas text-ink',
                  )}
                >
                  {m.text}
                </div>
                <span className="mt-1 font-sans text-[10.5px] font-medium text-faint">{timeAgo(m.createdAt)}</span>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2.5 border-t border-line p-3.5">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a message..."
          className="flex-1"
        />
        <Button type="submit" disabled={sendMessage.isPending}>
          Send
        </Button>
      </form>
    </>
  );
}
