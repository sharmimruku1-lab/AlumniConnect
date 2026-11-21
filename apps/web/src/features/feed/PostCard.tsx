import { PersonLink } from '@/components/PersonLink';
import { type KeyboardEvent, useState } from 'react';
import { Avatar, Card } from '@/components/ui';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/timeAgo';
import { useDisplayProfile } from '@/features/profile/profileApi';
import { useAddCommentMutation, useLikeMutation, useVoteMutation, type ApiPost } from './feedApi';

export function PostCard({ post, communityId }: { post: ApiPost; communityId: string | undefined }) {
  const like = useLikeMutation(communityId);
  const addComment = useAddCommentMutation(communityId);
  const vote = useVoteMutation(communityId);
  const { avatar: myAvatar } = useDisplayProfile();

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draftComment, setDraftComment] = useState('');

  function submitComment() {
    const text = draftComment.trim();
    if (!text) return;
    addComment.mutate({ postId: post.id, text });
    setDraftComment('');
  }

  function handleCommentKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') submitComment();
  }

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2.5">
        <PersonLink userId={post.author.id}><Avatar src={post.author.avatar} alt="" size={42} /></PersonLink>
        <div className="flex-1">
          <p className="font-display text-sm font-bold text-ink"><PersonLink userId={post.author.id}>{post.author.name}</PersonLink></p>
          <p className="font-sans text-xs font-medium text-muted">{timeAgo(post.createdAt)}</p>
        </div>
        {post.isPoll && (
          <span className="rounded-full bg-accent-tint px-2.5 py-1 font-display text-[11px] font-bold text-accent">
            POLL
          </span>
        )}
      </div>

      <p className="mt-3 whitespace-pre-wrap break-words font-sans text-[14.5px] font-medium leading-[1.55] text-ink"><Linkified text={post.text} /></p>

      {post.poll && (
        <div className="mt-3 flex flex-col gap-2">
          {post.poll.options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={post.poll!.voted || vote.isPending}
              onClick={() => vote.mutate({ postId: post.id, optionId: opt.id })}
              className={cn(
                'relative overflow-hidden rounded-[9px] border-[1.5px] border-line px-3 py-2.5 text-left',
                post.poll!.voted ? 'cursor-default' : 'cursor-pointer',
              )}
            >
              <div
                className={cn(
                  'absolute inset-y-0 left-0 z-0',
                  opt.id === post.poll!.votedOptionId ? 'bg-primary-tint' : 'bg-canvas',
                )}
                style={{ width: `${opt.pct}%` }}
              />
              <div className="relative z-10 flex justify-between font-sans text-[13px] font-semibold text-ink">
                <span>{opt.label}</span>
                <span>{opt.pct}%</span>
              </div>
            </button>
          ))}
          <p className="font-sans text-xs font-medium text-faint">
            {post.poll.options.reduce((sum, o) => sum + o.votes, 0)} votes
          </p>
        </div>
      )}

      <div className="mt-3.5 flex gap-4 border-t border-line pt-3 font-display text-[13px] font-bold text-muted">
        <button
          type="button"
          disabled={like.isPending}
          onClick={() => like.mutate({ postId: post.id, liked: post.liked })}
          className={cn('cursor-pointer border-none bg-transparent p-0', post.liked && 'text-primary')}
        >
          👍 {post.likeCount}
        </button>
        <button
          type="button"
          onClick={() => setCommentsOpen((v) => !v)}
          className="cursor-pointer border-none bg-transparent p-0"
        >
          💬 {post.comments.length}
        </button>
        <span className="cursor-pointer">↗ Share</span>
      </div>

      {commentsOpen && (
        <div className="mt-3 flex flex-col gap-2.5">
          {post.comments.map((c) => (
            <div key={c.id} className="flex gap-2">
              <PersonLink userId={c.author.id}><Avatar src={c.author.avatar} alt="" size={30} /></PersonLink>
              <div className="rounded-2xl bg-canvas px-3 py-2">
                <p className="font-display text-[12.5px] font-bold text-ink"><PersonLink userId={c.author.id}>{c.author.name}</PersonLink></p>
                <p className="font-sans text-[13px] font-medium text-ink">{c.text}</p>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2">
            <Avatar src={myAvatar} alt="" size={30} />
            <input
              value={draftComment}
              onChange={(e) => setDraftComment(e.target.value)}
              onKeyDown={handleCommentKeyDown}
              placeholder="Write a comment..."
              aria-label={`Comment on ${post.author.name}'s post`}
              className="flex-1 rounded-2xl border-none bg-canvas px-3.5 py-2 font-sans text-[13px] font-medium text-ink outline-none"
            />
          </div>
        </div>
      )}
    </Card>
  );
}

function Linkified({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a key={i} href={part} target="_blank" rel="noreferrer noopener" className="font-bold text-primary underline-offset-2 hover:underline">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
