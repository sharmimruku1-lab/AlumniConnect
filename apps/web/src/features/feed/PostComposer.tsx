import { useState } from 'react';
import { Avatar, Button, Card, EmptyState, Input, Select } from '@/components/ui';
import { useDisplayProfile } from '@/features/profile/profileApi';
import type { CommunityKind } from '@/types';
import { useCreatePostMutation, useMyCommunitiesQuery } from './feedApi';

/**
 * Create a post / poll / resource link into the caller's department or batch
 * community. Used on Feed and on profile pages.
 */
export function PostComposer({
  showCommunityPicker = false,
  fixedCommunity,
  mentionName,
}: {
  /** When true, user can choose Batch vs Department before posting. */
  showCommunityPicker?: boolean;
  /** When set (e.g. from Feed tabs), locks the target community kind. */
  fixedCommunity?: CommunityKind;
  /** Optional name to mention (connected profile) — prepended into the draft. */
  mentionName?: string;
}) {
  const profile = useDisplayProfile();
  const { data: communities, isLoading } = useMyCommunitiesQuery();
  const [community, setCommunity] = useState<CommunityKind>(fixedCommunity ?? 'batch');
  const activeKind = fixedCommunity ?? community;

  const communityId = activeKind === 'batch' ? communities?.batch?.id : communities?.department.id;
  const communityLabel =
    activeKind === 'batch' ? `Batch of ${profile.gradYear}` : `${profile.department} Dept.`;

  const createPost = useCreatePostMutation(communityId);

  const [composerText, setComposerText] = useState(mentionName ? `@${mentionName} ` : '');
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [resourceOpen, setResourceOpen] = useState(false);
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [postedNote, setPostedNote] = useState<string | null>(null);

  function handleSubmitPost() {
    const text = composerText.trim();
    if (!text || !communityId) return;
    createPost.mutate(
      { text },
      {
        onSuccess: () => {
          setComposerText(mentionName ? `@${mentionName} ` : '');
          setPostedNote(`Posted to ${communityLabel}`);
        },
      },
    );
  }

  function handleCreatePoll() {
    const q = pollQuestion.trim();
    const options = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!q || options.length < 2 || !communityId) return;
    createPost.mutate(
      { text: q, isPoll: true, options },
      {
        onSuccess: () => {
          setPollOpen(false);
          setPollQuestion('');
          setPollOptions(['', '']);
          setPostedNote(`Poll posted to ${communityLabel}`);
        },
      },
    );
  }

  function handleShareResource() {
    const title = resourceTitle.trim();
    const url = resourceUrl.trim();
    if (!title || !/^https?:\/\//i.test(url) || !communityId) return;
    createPost.mutate(
      { text: `📎 ${title}\n${url}` },
      {
        onSuccess: () => {
          setResourceOpen(false);
          setResourceTitle('');
          setResourceUrl('');
          setPostedNote(`Resource shared with ${communityLabel}`);
        },
      },
    );
  }

  if (isLoading) return <EmptyState>Loading communities…</EmptyState>;
  if (!communities) return null;

  return (
    <div className="flex flex-col gap-3">
      <Card className="p-4">
        {showCommunityPicker && !fixedCommunity && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <p className="font-display text-[13px] font-bold text-ink">Create a post</p>
            <Select
              value={community}
              onChange={(e) => setCommunity(e.target.value as CommunityKind)}
              aria-label="Post to community"
              className="ml-auto w-auto min-w-[180px] py-2"
            >
              <option value="batch">Batch of {profile.gradYear}</option>
              <option value="department">{profile.department} Dept.</option>
            </Select>
          </div>
        )}

        <div className="flex gap-3">
          <Avatar src={profile.avatar} alt="" size={40} />
          <Input
            value={composerText}
            onChange={(e) => {
              setComposerText(e.target.value);
              setPostedNote(null);
            }}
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
            onClick={() => {
              setPollOpen(true);
              setResourceOpen(false);
              setPostedNote(null);
            }}
            className="flex-1 cursor-pointer rounded-[9px] border-none bg-transparent py-2 text-center font-display text-[13px] font-bold text-muted hover:bg-canvas"
          >
            📊 Poll
          </button>
          <button
            type="button"
            onClick={() => {
              setResourceOpen(true);
              setPollOpen(false);
              setPostedNote(null);
            }}
            className="flex-1 cursor-pointer rounded-[9px] border-none bg-transparent py-2 text-center font-display text-[13px] font-bold text-muted hover:bg-canvas"
          >
            📎 Resource
          </button>
        </div>
        {postedNote && (
          <p className="mt-2 font-sans text-xs font-semibold text-success">{postedNote} — see it on Feed.</p>
        )}
      </Card>

      {pollOpen && (
        <Card className="border-[1.5px] border-primary p-4">
          <p className="mb-2 font-display text-[13px] font-bold text-ink">Create a poll for {communityLabel}</p>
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
            <Button variant="primary" className="flex-1 py-2.5" onClick={handleCreatePoll} disabled={createPost.isPending}>
              Publish poll
            </Button>
          </div>
        </Card>
      )}

      {resourceOpen && (
        <Card className="border-[1.5px] border-primary p-4">
          <p className="mb-2 font-display text-[13px] font-bold text-ink">Share a resource with {communityLabel}</p>
          <Input
            value={resourceTitle}
            onChange={(e) => setResourceTitle(e.target.value)}
            placeholder="Title"
            aria-label="Resource title"
            className="mb-2"
          />
          <Input
            value={resourceUrl}
            onChange={(e) => setResourceUrl(e.target.value)}
            placeholder="https://..."
            aria-label="Resource link"
            className="mb-2"
          />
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
    </div>
  );
}
