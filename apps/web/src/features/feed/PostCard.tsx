import { AnimatedNumber, CountLabel } from '@/components/AnimatedNumber';
import { PersonLink } from '@/components/PersonLink';
import { type KeyboardEvent, useState } from 'react';
import { IconChartBar, IconCircleCheck, IconMessageCircle, IconSend, IconThumbUp } from '@tabler/icons-react';
import { Avatar, Card, Chip } from '@/components/ui';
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
  // Bumped when the viewer taps Like, so the thumbs-up pops only on that tap (not on page load).
  const [likePop, setLikePop] = useState(0);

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
    <Card className="p-[18px]">
      <div className="flex items-center gap-3">
        <PersonLink userId={post.author.id}><Avatar src={post.author.avatar} alt="" size={44} /></PersonLink>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[14px] font-bold text-ink"><PersonLink userId={post.author.id}>{post.author.name}</PersonLink></p>
          <p className="font-sans text-[12.5px] font-medium text-muted">{timeAgo(post.createdAt)}</p>
        </div>
        {post.isPoll && <Chip tone="violet" icon={IconChartBar}>Poll</Chip>}
      </div>

      <p className="mt-3 whitespace-pre-wrap break-words font-sans text-[15px] leading-[1.65] text-ink"><Linkified text={post.text} /></p>

      {post.poll && (
        <div className="mt-3 flex flex-col gap-2">
          {post.poll.options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={post.poll!.voted || vote.isPending}
              onClick={() => vote.mutate({ postId: post.id, optionId: opt.id })}
              className={cn(
                'relative overflow-hidden rounded-xl border bg-white/60 px-3.5 py-2.5 text-left transition',
                opt.id === post.poll!.votedOptionId ? 'border-primary-light' : 'border-primary-tint',
                post.poll!.voted ? 'cursor-default' : 'cursor-pointer hover:border-primary-light hover:bg-white',
              )}
            >
              {post.poll!.voted && (
                <div
                  className={cn(
                    'absolute inset-y-0 left-0 z-0 origin-left animate-grow-x transition-[width] duration-500 ease-out',
                    opt.id === post.poll!.votedOptionId ? 'bg-gradient-to-r from-sky/80 to-primary-tint' : 'bg-primary-tint/70',
                  )}
                  style={{ width: `${opt.pct}%` }}
                />
              )}
              <div className="relative z-10 flex justify-between gap-3 font-sans text-[14px] font-semibold text-ink">
                <span className="inline-flex items-center gap-1.5">
                  {opt.id === post.poll!.votedOptionId && <IconCircleCheck size={17} stroke={2} className="text-primary-dark" aria-hidden />}
                  {opt.label}
                </span>
                {post.poll!.voted && <AnimatedNumber value={opt.pct} suffix="%" />}
              </div>
            </button>
          ))}
          <p className="font-sans text-[12.5px] font-medium text-muted">
            <CountLabel value={post.poll.options.reduce((sum, o) => sum + o.votes, 0)} one="vote" many="votes" />
            {post.poll.voted ? ' · you voted' : ' · tap an option to vote'}
          </p>
        </div>
      )}

      <div className="mt-3.5 flex gap-1 border-t border-line pt-2.5 font-display text-[13px] font-bold">
        <button
          type="button"
          disabled={like.isPending}
          aria-pressed={post.liked}
          onClick={() => {
            if (!post.liked) setLikePop((n) => n + 1);
            like.mutate({ postId: post.id, liked: post.liked });
          }}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-none px-3 py-2 transition',
            post.liked ? 'bg-primary-tint text-primary-deep' : 'bg-transparent text-muted hover:bg-primary-tint/60 hover:text-ink',
          )}
        >
          <IconThumbUp key={likePop} size={18} stroke={1.8} className={likePop > 0 ? 'animate-pop' : undefined} aria-hidden />
          {post.liked ? 'Liked' : 'Like'}
          {post.likeCount > 0 && <span className="font-sans font-semibold">· <AnimatedNumber value={post.likeCount} /></span>}
        </button>
        <button
          type="button"
          aria-expanded={commentsOpen}
          onClick={() => setCommentsOpen((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-none bg-transparent px-3 py-2 text-muted transition hover:bg-primary-tint/60 hover:text-ink"
        >
          <IconMessageCircle size={18} stroke={1.8} aria-hidden />
          {post.comments.length === 0 ? 'Comment' : <CountLabel value={post.comments.length} one="comment" many="comments" />}
        </button>
      </div>

      {commentsOpen && (
        <div className="mt-3 flex animate-fade-down flex-col gap-2.5">
          {post.comments.map((c) => (
            <div key={c.id} className="flex animate-fade-in gap-2.5">
              <PersonLink userId={c.author.id}><Avatar src={c.author.avatar} alt="" size={32} /></PersonLink>
              <div className="min-w-0 rounded-[4px_16px_16px_16px] bg-primary-tint/50 px-3.5 py-2">
                <p className="font-display text-[13px] font-bold text-ink"><PersonLink userId={c.author.id}>{c.author.name}</PersonLink></p>
                <p className="whitespace-pre-wrap break-words font-sans text-[13.5px] text-ink">{c.text}</p>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2.5">
            <Avatar src={myAvatar} alt="" size={32} />
            <div className="flex flex-1 items-center rounded-2xl border border-primary-tint bg-white/80 pr-1 focus-within:border-primary-light focus-within:ring-4 focus-within:ring-primary/10">
              <input
                value={draftComment}
                onChange={(e) => setDraftComment(e.target.value)}
                onKeyDown={handleCommentKeyDown}
                placeholder="Write a comment…"
                aria-label={`Comment on ${post.author.name}'s post`}
                className="flex-1 border-none bg-transparent px-3.5 py-2 font-sans text-[13.5px] text-ink outline-none focus-visible:ring-0"
              />
              <button
                type="button"
                aria-label="Send comment"
                onClick={submitComment}
                disabled={!draftComment.trim() || addComment.isPending}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border-none bg-transparent text-primary-dark transition hover:bg-primary-tint disabled:cursor-default disabled:text-faint"
              >
                <IconSend size={17} stroke={1.8} aria-hidden />
              </button>
            </div>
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
          <a key={i} href={part} target="_blank" rel="noreferrer noopener" className="font-semibold text-primary-dark underline-offset-2 hover:underline">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
