import { type KeyboardEvent } from 'react';
import { Avatar, Card } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { Post } from '@/types';
import { useDisplayProfile } from '@/features/profile/profileApi';
import { useAppStore } from '@/stores/useAppStore';

export function PostCard({ post }: { post: Post }) {
  const toggleLike = useAppStore((s) => s.toggleLike);
  const toggleComments = useAppStore((s) => s.toggleComments);
  const setDraftComment = useAppStore((s) => s.setDraftComment);
  const submitComment = useAppStore((s) => s.submitComment);
  const votePoll = useAppStore((s) => s.votePoll);
  const { name: myName, avatar: myAvatar } = useDisplayProfile();

  const totalVotes = post.isPoll ? (post.options ?? []).reduce((sum, o) => sum + o.votes, 0) : 0;

  function handleCommentKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') submitComment(post.id, myName, myAvatar);
  }

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2.5">
        <Avatar src={post.avatar} alt="" size={42} />
        <div className="flex-1">
          <p className="font-display text-sm font-bold text-ink">{post.author}</p>
          <p className="font-sans text-xs font-medium text-muted">{post.meta}</p>
        </div>
        {post.isPoll && (
          <span className="rounded-full bg-accent-tint px-2.5 py-1 font-display text-[11px] font-bold text-accent">
            POLL
          </span>
        )}
      </div>

      <p className="mt-3 font-sans text-[14.5px] font-medium leading-[1.55] text-ink">{post.text}</p>

      {post.isPoll && post.options && (
        <div className="mt-3 flex flex-col gap-2">
          {post.options.map((opt, i) => {
            const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
            return (
              <button
                key={opt.label}
                type="button"
                disabled={post.voted}
                onClick={() => votePoll(post.id, i)}
                className={cn(
                  'relative overflow-hidden rounded-[9px] border-[1.5px] border-line px-3 py-2.5 text-left',
                  post.voted ? 'cursor-default' : 'cursor-pointer',
                )}
              >
                <div
                  className="absolute inset-y-0 left-0 z-0 bg-primary-tint"
                  style={{ width: `${pct}%` }}
                />
                <div className="relative z-10 flex justify-between font-sans text-[13px] font-semibold text-ink">
                  <span>{opt.label}</span>
                  <span>{pct}%</span>
                </div>
              </button>
            );
          })}
          <p className="font-sans text-xs font-medium text-faint">{totalVotes} votes</p>
        </div>
      )}

      <div className="mt-3.5 flex gap-4 border-t border-line pt-3 font-display text-[13px] font-bold text-muted">
        <button
          type="button"
          onClick={() => toggleLike(post.id)}
          className={cn('cursor-pointer border-none bg-transparent p-0', post.liked && 'text-primary')}
        >
          👍 {post.likes}
        </button>
        <button
          type="button"
          onClick={() => toggleComments(post.id)}
          className="cursor-pointer border-none bg-transparent p-0"
        >
          💬 {post.comments.length}
        </button>
        <span className="cursor-pointer">↗ Share</span>
      </div>

      {post.commentsOpen && (
        <div className="mt-3 flex flex-col gap-2.5">
          {post.comments.map((c, i) => (
            <div key={i} className="flex gap-2">
              <Avatar src={c.avatar} alt="" size={30} />
              <div className="rounded-2xl bg-canvas px-3 py-2">
                <p className="font-display text-[12.5px] font-bold text-ink">{c.author}</p>
                <p className="font-sans text-[13px] font-medium text-ink">{c.text}</p>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <Avatar src={myAvatar} alt="" size={30} />
            <input
              value={post.newComment}
              onChange={(e) => setDraftComment(post.id, e.target.value)}
              onKeyDown={handleCommentKeyDown}
              placeholder="Write a comment..."
              aria-label={`Comment on ${post.author}'s post`}
              className="flex-1 rounded-2xl border-none bg-canvas px-3.5 py-2 font-sans text-[13px] font-medium text-ink outline-none"
            />
          </div>
        </div>
      )}
    </Card>
  );
}
