import { useState } from 'react';
import { Avatar, Button, Card, Input, TabBar } from '@/components/ui';
import type { CommunityKind } from '@/types';
import { useDisplayProfile } from '@/features/profile/profileApi';
import { useAppStore } from '@/stores/useAppStore';
import { PostCard } from './PostCard';

/**
 * Feed screen: a community switcher (batch vs department), a post/poll
 * composer, and the post list. Matches Module 5/6 (Department & Batch
 * Communities) and Module 8 (Career Feed) from the SRS — see
 * AlumniConnect_Architecture_v1.0.md §5.3 #1 for why these are one
 * `communities` concept rather than two.
 */
export function FeedScreen() {
  const profile = useDisplayProfile();
  const posts = useAppStore((s) => s.posts);
  const addPost = useAppStore((s) => s.addPost);
  const addPoll = useAppStore((s) => s.addPoll);

  const [community, setCommunity] = useState<CommunityKind>('batch');
  const [composerText, setComposerText] = useState('');
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');

  const communityLabel =
    community === 'batch' ? `Batch of ${profile.gradYear}` : `${profile.department} Dept.`;

  function handleSubmitPost() {
    const text = composerText.trim();
    if (!text) return;
    addPost(text, profile.name, profile.avatar);
    setComposerText('');
  }

  function handleCreatePoll() {
    const q = pollQuestion.trim();
    if (!q) return;
    addPoll(q, profile.name, profile.avatar);
    setPollOpen(false);
    setPollQuestion('');
  }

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
            <Button variant="primary" className="flex-1 py-2.5" onClick={handleCreatePoll}>
              Publish poll
            </Button>
          </div>
        </Card>
      )}

      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </>
  );
}
