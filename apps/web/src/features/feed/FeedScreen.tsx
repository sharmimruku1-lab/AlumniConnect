import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IconBuildingCommunity, IconChartBar, IconLink, IconNews, IconPlus, IconSchool, IconShieldStar, IconX } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { ChooseBatch } from '@/features/batches/ChooseBatch';
import { Avatar, Button, Card, EmptyState, Input, SkeletonList, TabBar, Textarea } from '@/components/ui';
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
 * department, and your batch inside it — "51st batch"), so there's no
 * join/leave flow. A member without a batch is asked to choose it.
 */
export function FeedScreen() {
  const profile = useDisplayProfile();
  const { data: communities, isLoading: communitiesLoading } = useMyCommunitiesQuery();

  const [community, setCommunity] = useState<CommunityKind>('department');
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // "Create" (top bar / phone tab bar) lands here with ?compose=1: focus the composer.
  useEffect(() => {
    if (searchParams.get('compose') !== '1' || communitiesLoading) return;
    composerRef.current?.focus();
    composerRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const next = new URLSearchParams(searchParams);
    next.delete('compose');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, communitiesLoading]);
  const batch = communities?.batch ?? null;
  const communityId = community === 'batch' ? batch?.id : communities?.department.id;

  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = usePostsQuery(communityId);
  const createPost = useCreatePostMutation(communityId);

  const [composerText, setComposerText] = useState('');
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [resourceOpen, setResourceOpen] = useState(false);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');

  const communityLabel = community === 'batch' ? (batch?.label ?? 'your batch') : profile.department;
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
      { text: `${title}\n${url}` },
      {
        onSuccess: () => {
          setResourceOpen(false);
          setResourceTitle('');
          setResourceUrl('');
        },
      },
    );
  }

  if (communitiesLoading) return <SkeletonList variant="post" count={2} />;

  const composerTool =
    'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-none bg-transparent px-2.5 py-1.5 font-display text-[13px] font-bold text-muted transition hover:bg-primary-tint/70 hover:text-primary-deep';

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabBar
          label="Community"
          variant="card"
          active={community}
          onChange={setCommunity}
          tabs={[
            { id: 'department', label: profile.department || 'Department', icon: IconBuildingCommunity },
            { id: 'batch', label: batch?.label ?? 'My batch', icon: IconSchool },
          ]}
        />
        {community === 'batch' && batch?.canModerate ? (
          <Link
            to="/app/moderate"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF0FF] px-3 py-1.5 font-display text-[12px] font-bold text-[#4F46E5] no-underline transition hover:bg-[#E2E5FF]"
          >
            <IconShieldStar size={15} stroke={2} aria-hidden />
            You moderate this batch
          </Link>
        ) : (
          <p className="hidden font-sans text-[12.5px] font-medium text-muted nav:block">
            {community === 'batch' ? `Only the ${profile.department} ${batch?.label ?? 'batch'}` : 'Everyone from your department'}
          </p>
        )}
      </div>

      {community === 'batch' && !batch ? (
        <ChooseBatch />
      ) : (
        <>
          <Card className="p-4">
            <div className="flex gap-3">
              <Avatar src={profile.avatar} alt="" size={42} />
              <Textarea
                ref={composerRef}
                rows={composerText ? 3 : 1}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmitPost();
                }}
                placeholder={`Share with ${communityLabel}…`}
                aria-label="Share an update"
                className="flex-1 py-2.5"
              />
            </div>
            <div className="mt-3 flex items-center gap-1 pl-[54px]">
              <button type="button" onClick={() => { setPollOpen(true); setResourceOpen(false); }} className={composerTool}>
                <IconChartBar size={17} stroke={1.8} className="text-primary-dark" aria-hidden />
                Poll
              </button>
              <button type="button" onClick={() => { setResourceOpen(true); setPollOpen(false); }} className={composerTool}>
                <IconLink size={17} stroke={1.8} className="text-primary-dark" aria-hidden />
                Link
              </button>
              <Button className="ml-auto px-5" onClick={handleSubmitPost} disabled={createPost.isPending || !composerText.trim()}>
                {createPost.isPending ? 'Posting…' : 'Post'}
              </Button>
            </div>
          </Card>

          {pollOpen && (
            <Card strong className="animate-fade-down p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display text-[14px] font-extrabold text-ink">New poll for {communityLabel}</p>
                <button type="button" aria-label="Close" onClick={() => setPollOpen(false)} className="cursor-pointer rounded-lg border-none bg-transparent p-1 text-muted hover:bg-primary-tint">
                  <IconX size={18} aria-hidden />
                </button>
              </div>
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
                  className="mb-3 inline-flex cursor-pointer items-center gap-1 border-none bg-transparent font-sans text-[13px] font-bold text-primary-dark"
                >
                  <IconPlus size={15} stroke={2} aria-hidden />
                  Add option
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
            <Card strong className="animate-fade-down p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="font-display text-[14px] font-extrabold text-ink">Share a link with {communityLabel}</p>
                <button type="button" aria-label="Close" onClick={() => setResourceOpen(false)} className="cursor-pointer rounded-lg border-none bg-transparent p-1 text-muted hover:bg-primary-tint">
                  <IconX size={18} aria-hidden />
                </button>
              </div>
              <Input value={resourceTitle} onChange={(e) => setResourceTitle(e.target.value)} placeholder="What is it? e.g. Interview prep notes" aria-label="Link title" className="mb-2" />
              <Input value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} placeholder="https://" aria-label="Link URL" className="mb-2" />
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
            <SkeletonList variant="post" count={3} />
          ) : posts.length === 0 ? (
            <EmptyState icon={IconNews}>Nothing here yet. Start the conversation with {communityLabel}.</EmptyState>
          ) : (
            // Keyed by community so switching feeds replays the gentle entrance.
            <div key={communityId} className="stagger flex flex-col gap-4">
              {posts.map((post) => (
                <PostCard key={post.id} post={post} communityId={communityId} canModerate={community === 'batch' && !!batch?.canModerate} />
              ))}
            </div>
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
      )}
    </>
  );
}
