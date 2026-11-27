import { useState, type ReactNode } from 'react';
import { Button, Card, EmptyState, TabBar } from '@/components/ui';
import { useContentEventsQuery, useContentJobsQuery, useContentPostsQuery } from './adminApi';
import { EventItem, JobItem, PostItem } from './ContentCards';

type Kind = 'posts' | 'jobs' | 'events';

interface PagedQuery<T> {
  data?: { pages: { data: T[] }[] };
  isLoading: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
}

function List<T extends { id: string }>({ query, empty, render }: { query: PagedQuery<T>; empty: string; render: (item: T) => ReactNode }) {
  const items = query.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <>
      <div className="flex flex-col gap-3">
        {query.isLoading ? <EmptyState>Loading…</EmptyState> : items.length === 0 ? <EmptyState>{empty}</EmptyState> : items.map((i) => <div key={i.id}>{render(i)}</div>)}
      </div>
      {query.hasNextPage && (
        <Button variant="secondary" className="self-center px-6 py-2.5" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </>
  );
}

/** What this department's students have posted, newest first. Read-only. */
export function ContentPanel() {
  const [kind, setKind] = useState<Kind>('posts');
  const posts = useContentPostsQuery();
  const jobs = useContentJobsQuery();
  const events = useContentEventsQuery();

  return (
    <>
      <Card className="p-4">
        <p className="font-sans text-xs font-medium text-muted">
          Everything your department&apos;s students have posted — including in shared batch feeds — newest first. This view is read-only; private messages are not shown.
        </p>
        <div className="mt-3">
          <TabBar
            label="Content type"
            active={kind}
            onChange={setKind}
            tabs={[
              { id: 'posts', label: '📝 Posts & comments' },
              { id: 'jobs', label: '💼 Jobs' },
              { id: 'events', label: '📅 Events' },
            ]}
          />
        </div>
      </Card>
      {kind === 'posts' && <List query={posts} empty="No posts from your students yet." render={(p) => <PostItem post={p} />} />}
      {kind === 'jobs' && <List query={jobs} empty="No job posts from your students yet." render={(j) => <JobItem job={j} />} />}
      {kind === 'events' && <List query={events} empty="No events created by your students yet." render={(e) => <EventItem event={e} />} />}
    </>
  );
}
