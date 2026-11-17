import { useState } from 'react';
import { Avatar, Button, Card, EmptyState, Input, TabBar } from '@/components/ui';
import type { CommunityKind } from '@/types';
import { useDisplayProfile } from '@/features/profile/profileApi';
import { PostCard } from './PostCard';
import { useCreatePostMutation, useMyCommunitiesQuery, usePostsQuery } from './feedApi';

/**
 * Feed screen: a community switcher (batch vs department), a post/poll
 * composer, and the post list. Matches Module 5/6 (Department & Batch
 * Communities) and Module 8 (Career Feed) from the SRS — see
 * AlumniConnect_Architecture_v1.0.md §5.3 #1 for why these are one
 * `communities` concept rather than two. Membership is implicit (your own
 * department/graduation year), matching the SRS/prototype — there's no
 * join/leave flow.
 */
export function FeedScreen() {
  const profile = useDisplayProfile();
  const { data: communities, isLoading: communitiesLoading } = useMyCommunitiesQuery();

  const [community, setCommunity] = useState<CommunityKind>('batch');
  const communityId = community === 'batch' ? communities?.batch.id : communities?.department.id;

  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = usePostsQuery(communityId);
  const createPost = useCreatePostMutation(communityId);

  const [composerText, setComposerText] = useState('');
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [resourceOpen, setResourceOpen] = useState(false);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');

  const communityLabel =
    community === 'batch' ? `Batch of ${profile.gradYear}` : `${profile.department} Dept.`;
  const posts = data?.pages.flatMap((page) => page.data) ?? [];

  function handleSubmitPost() {
    const text = composerText.trim();
    if (!text) return;
    createPost.mutate({ text }, { onSuccess: () => setComposerText('') });
  }

  function handleCreatePoll() {
    const q = pollQuestion.trim();
    const options = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!q || options.length < 2) return;
    createPost.mutate(
      { text: q, isPoll: true, options },
      {
        onSuccess: () => {
          setPollOpen(false);
          setPollQuestion('');
          setPollOptions(['', '']);
        },
      },
    );
  }

  function handleShareResource() {
    const title = resourceTitle.trim();
    const url = resourceUrl.trim();
    if (!title || !/^https?:\/\//i.test(url)) return;
    createPost.mutate(
      { text: `📎 ${title}\n${url}` },
      {
        onSuccess: () => {
          setResourceOpen(false);
          setResourceTitle('');
          setResourceUrl('');
        },
      },
    );
  }

  if (communitiesLoading) return <EmptyState>Loading…</EmptyState>;

  return (
    <>
      <TabBar
        label="Community"
        variant="card"
        active={community}
        onChange={setCommunity}
        tabs={[
          { id: 'batch', label: `🎓 Batch of ${profile.gradYear}` },
          { id: 'department', label: `🏛 ${profile.department} Dept.` },
        ]}
      />

      <Card className="p-4">
        <div className="flex gap-3">
          <Avatar src={profile.avatar} alt="" size={40} />
          <Input
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            placeholder={`Share an update with ${communityLabel}...`}
            aria-label="Share an update"
            className="flex-1 rounded-[22px] border-none bg-canvas py-2.5"
          />
        </div>
        <div className="mt-3 flex gap-2 border-t border-line pt-3">
          <button
            type="button"
            onClick={handleSubmitPost}
            disabled={createPost.isPending}
            className="flex-1 cursor-pointer rounded-[9px] border-none bg-transparent py-2 text-center font-display text-[13px] font-bold text-muted hover:bg-canvas"
          >
            📝 Post
          </button>
          <button
            type="button"
            onClick={() => setPollOpen(true)}
            className="flex-1 cursor-pointer rounded-[9px] border-none bg-transparent py-2 text-center font-display text-[13px] font-bold text-muted hover:bg-canvas"
          >
            📊 Poll
          </button>
          <button
            type="button"
            onClick={() => setResourceOpen(true)}
            className="flex-1 cursor-pointer rounded-[9px] border-none bg-transparent py-2 text-center font-display text-[13px] font-bold text-muted hover:bg-canvas"
          >
            📎 Resource
          </button>
        </div>
      </Card>

      {pollOpen && (
        <Card className="border-[1.5px] border-primary p-4">
          <p className="mb-2 font-display text-[13px] font-bold text-ink">
            Create a poll for {communityLabel}
          </p>
          <Input
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="Ask a question..."
            className="mb-2"
          />
          {pollOptions.map((opt, i) => (
            <Input
              key={i}
              value={opt}
              onChange={(e) => setPollOptions((o) => o.map((v, j) => (j === i ? e.target.value : v)))}
              placeholder={`Option ${i + 1}`}
              aria-label={`Poll option ${i + 1}`}
              className="mb-2"
            />
          ))}
          {pollOptions.length < 6 && (
            <button
              type="button"
              onClick={() => setPollOptions((o) => [...o, ''])}
              className="mb-3 cursor-pointer border-none bg-transparent font-sans text-xs font-bold text-primary"
            >
              + Add option
            </button>
          )}
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1 py-2.5"
              onClick={() => {
                setPollOpen(false);
                setPollQuestion('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              className="flex-1 py-2.5"
              onClick={handleCreatePoll}
              disabled={createPost.isPending}
            >
              Publish poll
            </Button>
          </div>
        </Card>
      )}

      {resourceOpen && (
        <Card className="border-[1.5px] border-primary p-4">
          <p className="mb-2 font-display text-[13px] font-bold text-ink">Share a resource with {communityLabel}</p>
          <Input value={resourceTitle} onChange={(e) => setResourceTitle(e.target.value)} placeholder="Title" aria-label="Resource title" className="mb-2" />
          <Input value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} placeholder="https://..." aria-label="Resource link" className="mb-2" />
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 py-2.5" onClick={() => setResourceOpen(false)}>
              Cancel
            </Button>
            <Button className="flex-1 py-2.5" onClick={handleShareResource} disabled={createPost.isPending}>
              Share
            </Button>
          </div>
        </Card>
      )}

      {isLoading ? (
        <EmptyState>Loading…</EmptyState>
      ) : posts.length === 0 ? (
        <EmptyState>No posts yet — be the first to share something with {communityLabel}.</EmptyState>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} communityId={communityId} />)
      )}

      {hasNextPage && (
        <Button
          variant="secondary"
          className="self-center px-6 py-2.5"
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </>
  );
}
