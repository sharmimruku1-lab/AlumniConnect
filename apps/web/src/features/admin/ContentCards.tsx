import { AnimatedNumber, CountLabel } from '@/components/AnimatedNumber';
import { PersonLink } from '@/components/PersonLink';
import { IconThumbUp } from '@tabler/icons-react';
import { Avatar } from '@/components/ui';
import { timeAgo } from '@/lib/timeAgo';
import type { ApiContentEvent, ApiContentJob, ApiContentPost } from './adminApi';

/** Read-only renderings of what members post — the admin sees them but cannot react, reply or edit. */

export function PostItem({ post, showAuthor = true }: { post: ApiContentPost; showAuthor?: boolean }) {
  return (
    <article className="glass-card rounded-[18px] p-4">
      <header className="flex items-center gap-2.5">
        {showAuthor && (
          <PersonLink userId={post.author.id}>
            <Avatar src={post.author.avatar} alt="" size={34} />
          </PersonLink>
        )}
        <div className="min-w-0 flex-1">
          {showAuthor && (
            <p className="font-display text-[13px] font-bold text-ink">
              <PersonLink userId={post.author.id}>{post.author.name}</PersonLink>
            </p>
          )}
          <p className="font-sans text-[11px] font-medium text-muted">
            {post.community} · {timeAgo(post.createdAt)}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 font-sans text-[12px] font-semibold text-muted"><IconThumbUp size={15} stroke={1.8} aria-hidden /> <AnimatedNumber value={post.likeCount} /></span>
      </header>
      <p className="mt-2.5 whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-ink">{post.text}</p>
      {post.poll && (
        <ul className="mt-2.5 flex flex-col gap-1.5">
          {post.poll.options.map((o) => (
            <li key={o.id} className="relative overflow-hidden rounded-lg border border-primary-tint bg-white/60 px-3 py-1.5 font-sans text-xs font-semibold text-ink">
              <span className="absolute inset-y-0 left-0 bg-primary-tint" style={{ width: `${o.pct}%` }} aria-hidden />
              <span className="relative flex justify-between gap-3">
                <span>{o.label}</span>
                <span className="text-muted"><AnimatedNumber value={o.votes} /> · <AnimatedNumber value={o.pct} suffix="%" /></span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {post.comments.length > 0 && (
        <div className="mt-3 flex flex-col gap-2 border-t border-line pt-2.5">
          {post.comments.map((c) => (
            <p key={c.id} className="font-sans text-xs text-ink">
              <b className="font-display">
                <PersonLink userId={c.author.id}>{c.author.name}</PersonLink>
              </b>{' '}
              <span className="text-muted">{timeAgo(c.createdAt)}</span>
              <br />
              {c.text}
            </p>
          ))}
        </div>
      )}
    </article>
  );
}

export function JobItem({ job }: { job: ApiContentJob }) {
  return (
    <article className="glass-card rounded-[18px] p-4">
      <p className="font-display text-[13.5px] font-bold text-ink">{job.title}</p>
      <p className="font-sans text-xs font-medium text-muted">
        {job.company}
        {job.location ? ` · ${job.location}` : ''} · {job.type.replace('_', ' ').toLowerCase()} · posted by{' '}
        <PersonLink userId={job.postedBy.id}>{job.postedBy.name}</PersonLink> · {timeAgo(job.createdAt)}
      </p>
      <p className="mt-2 line-clamp-4 whitespace-pre-wrap font-sans text-[13px] text-ink">{job.description}</p>
      <p className="mt-2 font-sans text-[11px] font-semibold text-muted">
        <CountLabel value={job.referralRequests} one="referral request" many="referral requests" />
        {job.applyUrl && (
          <>
            {' · '}
            <a href={job.applyUrl} target="_blank" rel="noreferrer" className="text-primary-dark hover:underline">
              Apply link
            </a>
          </>
        )}
      </p>
    </article>
  );
}

export function EventItem({ event }: { event: ApiContentEvent }) {
  return (
    <article className="glass-card rounded-[18px] p-4">
      <p className="font-display text-[13.5px] font-bold text-ink">{event.title}</p>
      <p className="font-sans text-xs font-medium text-muted">
        {new Date(event.startAt).toLocaleString()}
        {event.location ? ` · ${event.location}` : ''} · created by <PersonLink userId={event.createdBy.id}>{event.createdBy.name}</PersonLink>
      </p>
      <p className="mt-2 line-clamp-3 whitespace-pre-wrap font-sans text-[13px] text-ink">{event.description}</p>
      <p className="mt-2 font-sans text-[11px] font-semibold text-muted">
        <AnimatedNumber value={event.going} /> going · <AnimatedNumber value={event.interested} /> interested
      </p>
    </article>
  );
}
