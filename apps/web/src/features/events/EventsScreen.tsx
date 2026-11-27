import { AnimatedNumber } from '@/components/AnimatedNumber';
import { DateTile } from '@/features/shell/RightRail';
import { IconCalendarEvent, IconChevronDown, IconChevronUp, IconPlus } from '@tabler/icons-react';
import { PersonLink } from '@/components/PersonLink';
import { type FormEvent, useState } from 'react';
import { Avatar, Button, Card, CardTitle, EmptyState, Field, Input, Textarea, PageHeader, SkeletonList } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  type ApiEvent,
  type RsvpStatus,
  useAttendeesQuery,
  useCreateEventMutation,
  useDeleteEventMutation,
  useEventsQuery,
  useRsvpMutation,
} from './eventsApi';

const RSVP_LABEL: Record<RsvpStatus, string> = {
  GOING: 'Going',
  INTERESTED: 'Interested',
  NOT_GOING: "Can't go",
};

function formatEventTime(startAt: string) {
  return new Date(startAt).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Module 14 (Events) from the SRS: organize an event, browse upcoming events, RSVP, see attendees. */
export function EventsScreen() {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useEventsQuery();
  const createEvent = useCreateEventMutation();
  const [composerOpen, setComposerOpen] = useState(false);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

  const events = data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <>
      <PageHeader
        title="Events"
        subtitle="Reunions, talks and meetups. RSVP so organizers know you're coming."
        actions={
          <Button variant={composerOpen ? 'secondary' : 'primary'} onClick={() => setComposerOpen((v) => !v)}>
            {composerOpen ? 'Cancel' : (<><IconPlus size={16} stroke={2.2} aria-hidden />Create event</>)}
          </Button>
        }
      />

      {composerOpen && (
        <EventComposer
          isPending={createEvent.isPending}
          onSubmit={(input) => createEvent.mutate(input, { onSuccess: () => setComposerOpen(false) })}
        />
      )}

      {isLoading ? (
        <SkeletonList variant="post" count={3} />
      ) : events.length === 0 ? (
        <EmptyState icon={IconCalendarEvent}>No upcoming events. Organize the first one for your classmates.</EmptyState>
      ) : (
        <div className="stagger flex flex-col gap-3.5">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isOwner={event.createdBy.id === currentUserId}
              expanded={expandedEventId === event.id}
              onToggleExpand={() => setExpandedEventId((id) => (id === event.id ? null : event.id))}
            />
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
  );
}

function EventComposer({
  onSubmit,
  isPending,
}: {
  onSubmit: (input: { title: string; description: string; location?: string; startAt: string }) => void;
  isPending: boolean;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startAt, setStartAt] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !startAt) return;
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      location: location.trim() || undefined,
      startAt: new Date(startAt).toISOString(),
    });
  }

  return (
    <Card strong className="animate-fade-down p-5">
      <div className="mb-3.5">
        <CardTitle>Create event</CardTitle>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="CS Homecoming Mixer" />
          </Field>
          <Field label="When">
            <Input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
          </Field>
        </div>
        <Field label="Location">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Campus Rooftop (optional)" />
        </Field>
        <Field label="Description">
          <Textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's the plan?"
          />
        </Field>
        <Button type="submit" className="self-start px-5 py-2.5" disabled={isPending}>
          {isPending ? 'Creating…' : 'Create event'}
        </Button>
      </form>
    </Card>
  );
}

function EventCard({
  event,
  isOwner,
  expanded,
  onToggleExpand,
}: {
  event: ApiEvent;
  isOwner: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const deleteEvent = useDeleteEventMutation();
  const rsvp = useRsvpMutation();
  const { data: attendees } = useAttendeesQuery(expanded ? event.id : null);

  return (
    <Card interactive className="p-5">
      <div className="flex items-start gap-3">
        <DateTile iso={event.startAt} size={52} />
        <div className="flex-1">
          <p className="font-display text-[16px] font-extrabold text-ink">{event.title}</p>
          <p className="font-sans text-xs font-medium text-muted">
            {formatEventTime(event.startAt)}
            {event.location ? ` · ${event.location}` : ''}
          </p>
          <p className="mt-0.5 font-sans text-[11.5px] font-medium text-faint">Organized by <PersonLink userId={event.createdBy.id}>{event.createdBy.name}</PersonLink></p>
        </div>
        {isOwner && (
          <Button variant="secondary" className="px-3 py-1.5 text-danger" onClick={() => deleteEvent.mutate(event.id)}>
            Delete
          </Button>
        )}
      </div>

      <p className="mt-3 whitespace-pre-wrap font-sans text-[14px] leading-relaxed text-ink">{event.description}</p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(['GOING', 'INTERESTED', 'NOT_GOING'] as RsvpStatus[]).map((status) => (
          <button
            key={status}
            type="button"
            disabled={rsvp.isPending}
            onClick={() => rsvp.mutate({ eventId: event.id, status })}
            className={cn(
              'cursor-pointer rounded-xl border px-3.5 py-2 font-display text-[12.5px] font-bold transition disabled:cursor-not-allowed',
              event.myStatus === status
                ? 'border-primary-light bg-primary-tint text-primary-deep'
                : 'border-primary-tint bg-white/70 text-muted hover:bg-white hover:text-ink',
            )}
          >
            {RSVP_LABEL[status]}
          </button>
        ))}
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="ml-auto inline-flex cursor-pointer items-center gap-1 border-none bg-transparent font-sans text-[13px] font-bold text-primary-dark"
        >
          <AnimatedNumber value={event.goingCount} /> going
          {expanded ? <IconChevronUp size={16} stroke={2} aria-hidden /> : <IconChevronDown size={16} stroke={2} aria-hidden />}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 border-t border-line pt-3">
          {!attendees || attendees.length === 0 ? (
            <p className="font-sans text-xs font-medium text-faint">No one's RSVP'd yet.</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {attendees.map((a) => (
                <div key={a.id} className="flex items-center gap-2.5">
                  <PersonLink userId={a.id}><Avatar src={a.avatar} alt={a.name} size={28} /></PersonLink>
                  <p className="font-display text-xs font-bold text-ink"><PersonLink userId={a.id}>{a.name}</PersonLink></p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
