import { AnimatedNumber, CountLabel } from '@/components/AnimatedNumber';
import { PersonLink } from '@/components/PersonLink';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import {
  IconChartBar,
  IconCircleCheck,
  IconDots,
  IconFlag,
  IconMessageCircle,
  IconPin,
  IconPinnedOff,
  IconSend,
  IconShieldStar,
  IconThumbUp,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import { Avatar, Button, Card, Chip, Input } from '@/components/ui';
import { useAuthStore } from '@/stores/useAuthStore';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/timeAgo';
import { useDisplayProfile } from '@/features/profile/profileApi';
import {
  useAddCommentMutation,
  useLikeMutation,
  useModeratePostMutation,
  useRemoveCommentMutation,
  useReportPostMutation,
  useVoteMutation,
  type ApiPost,
} from './feedApi';

/** Small "Moderator" badge next to a batch moderator's name in their batch feed. */
function ModBadge() {
  return (
    <span title="Batch moderator" className="ml-1.5 inline-flex translate-y-[-1px] items-center gap-0.5 rounded-full bg-[#EEF0FF] px-1.5 py-px align-middle font-sans text-[10.5px] font-bold text-[#4F46E5]">
      <IconShieldStar size={11} stroke={2.2} aria-hidden />
      Moderator
    </span>
  );
}

export function PostCard({
  post,
  communityId,
  canModerate = false,
}: {
  post: ApiPost;
  communityId: string | undefined;
  /** The viewer moderates this (batch) feed: show pin/remove actions. */
  canModerate?: boolean;
}) {
  const like = useLikeMutation(communityId);
  const removeComment = useRemoveCommentMutation(communityId);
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
    // focus-within lifts the card above its neighbours while its menu is open.
    <Card className={cn('relative p-[18px] focus-within:z-10', post.pinned && 'ring-1 ring-primary-light/60')}>
      {post.pinned && (
        <p className="-mt-1 mb-2.5 inline-flex items-center gap-1 font-display text-[12px] font-bold text-primary-dark">
          <IconPin size={14} stroke={2} aria-hidden />
          Pinned by a moderator
        </p>
      )}
      <div className="flex items-center gap-3">
        <PersonLink userId={post.author.id}><Avatar src={post.author.avatar} alt="" size={44} /></PersonLink>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[14px] font-bold text-ink">
            <PersonLink userId={post.author.id}>{post.author.name}</PersonLink>
            {post.author.isModerator && <ModBadge />}
          </p>
          <p className="font-sans text-[12.5px] font-medium text-muted">{timeAgo(post.createdAt)}</p>
        </div>
        {post.isPoll && <Chip tone="violet" icon={IconChartBar}>Poll</Chip>}
        <PostMenu post={post} communityId={communityId} canModerate={canModerate} />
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
                <p className="font-display text-[13px] font-bold text-ink">
                  <PersonLink userId={c.author.id}>{c.author.name}</PersonLink>
                  {c.author.isModerator && <ModBadge />}
                </p>
                <p className="whitespace-pre-wrap break-words font-sans text-[13.5px] text-ink">{c.text}</p>
              </div>
              {canModerate && (
                <button
                  type="button"
                  aria-label={`Remove ${c.author.name}'s comment`}
                  title="Remove comment"
                  disabled={removeComment.isPending}
                  onClick={() => removeComment.mutate(c.id)}
                  className="self-center rounded-lg border-none bg-transparent p-1 text-faint transition hover:bg-danger-tint hover:text-danger"
                >
                  <IconTrash size={15} stroke={1.8} aria-hidden />
                </button>
              )}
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

/**
 * The "…" menu on a post: anyone can report someone else's post (it goes to
 * the feed's moderators and the department admin); a batch moderator can also
 * pin, unpin and remove posts in their batch feed.
 */
function PostMenu({ post, communityId, canModerate }: { post: ApiPost; communityId: string | undefined; canModerate: boolean }) {
  const myId = useAuthStore((s) => s.user?.id);
  const report = useReportPostMutation();
  const moderate = useModeratePostMutation(communityId);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'menu' | 'report' | 'remove'>('menu');
  const [reason, setReason] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const isMine = post.author.id === myId;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (isMine && !canModerate) return null;

  const item =
    'flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-none bg-transparent px-3 py-2.5 text-left font-sans text-sm font-medium text-ink hover:bg-primary-tint/70';

  function openMenu() {
    setMode('menu');
    setReason('');
    setDone(null);
    setError(null);
    setOpen((v) => !v);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label="Post options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={openMenu}
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border-none bg-transparent text-muted transition hover:bg-primary-tint/70 hover:text-ink"
      >
        <IconDots size={18} stroke={1.8} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="glass-strong absolute right-0 top-9 z-20 w-64 origin-top-right animate-scale-in rounded-[18px] p-1.5">
          {done ? (
            <p className="px-3 py-2.5 font-sans text-[13px] font-medium text-ink">{done}</p>
          ) : mode === 'report' ? (
            <div className="p-2">
              <p className="mb-2 font-display text-[13px] font-bold text-ink">Why are you reporting this?</p>
              <Input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. spam, harassment" aria-label="Reason" />
              {error && <p className="mt-1.5 font-sans text-[12px] font-medium text-danger">{error}</p>}
              <div className="mt-2 flex gap-2">
                <Button type="button" variant="secondary" className="flex-1 py-2" onClick={() => setMode('menu')}>Back</Button>
                <Button
                  type="button"
                  className="flex-1 py-2"
                  disabled={reason.trim().length < 3 || report.isPending}
                  onClick={() => {
                    setError(null);
                    report.mutate(
                      { postId: post.id, reason: reason.trim() },
                      {
                        onSuccess: () =>
                          setDone(
                            communityId
                              ? 'Thanks. Batch moderators and the department admin can review this.'
                              : 'Thanks. The moderators will take a look.',
                          ),
                        onError: (err) => setError(err instanceof Error ? err.message : 'Could not send the report.'),
                      },
                    );
                  }}
                >
                  {report.isPending ? 'Sending…' : 'Report'}
                </Button>
              </div>
            </div>
          ) : mode === 'remove' ? (
            <div className="p-2">
              <p className="font-display text-[13px] font-bold text-ink">Remove this post from the batch feed?</p>
              <p className="mt-1 font-sans text-[12px] text-muted">It disappears for everyone. Your department admin can see that you removed it.</p>
              <div className="mt-2.5 flex gap-2">
                <Button variant="secondary" className="flex-1 py-2" onClick={() => setMode('menu')}>Cancel</Button>
                <Button
                  variant="danger"
                  className="flex-1 py-2"
                  disabled={moderate.isPending}
                  onClick={() => moderate.mutate({ postId: post.id, action: 'remove' }, { onSuccess: () => setOpen(false) })}
                >
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <>
              {canModerate && (
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  disabled={moderate.isPending}
                  onClick={() => moderate.mutate({ postId: post.id, action: post.pinned ? 'unpin' : 'pin' }, { onSuccess: () => setOpen(false) })}
                >
                  {post.pinned ? <IconPinnedOff size={18} stroke={1.8} className="text-muted" aria-hidden /> : <IconPin size={18} stroke={1.8} className="text-muted" aria-hidden />}
                  {post.pinned ? 'Unpin' : 'Pin to the top'}
                </button>
              )}
              {canModerate && (
                <button type="button" role="menuitem" className={`${item} text-danger hover:bg-danger-tint`} onClick={() => setMode('remove')}>
                  <IconTrash size={18} stroke={1.8} aria-hidden />
                  Remove post
                </button>
              )}
              {!isMine && (
                <button type="button" role="menuitem" className={item} onClick={() => setMode('report')}>
                  <IconFlag size={18} stroke={1.8} className="text-muted" aria-hidden />
                  Report post
                </button>
              )}
              <button type="button" role="menuitem" className={item} onClick={() => setOpen(false)}>
                <IconX size={18} stroke={1.8} className="text-muted" aria-hidden />
                Close
              </button>
            </>
          )}
        </div>
      )}
    </div>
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
