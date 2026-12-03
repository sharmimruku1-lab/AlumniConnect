import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Link } from 'react-router-dom';
import { IconCheck, IconUserPlus } from '@tabler/icons-react';
import { Avatar, Card } from '@/components/ui';
import { PersonLink } from '@/components/PersonLink';
import { useJobsQuery } from '@/features/jobs/jobsApi';
import { useEventsQuery } from '@/features/events/eventsApi';
import { useDiscoverQuery, useSendConnectionRequestMutation } from '@/features/network/networkApi';

function RailCard({ title, to, linkLabel, children }: { title: string; to: string; linkLabel: string; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display text-[14px] font-extrabold text-ink">{title}</h3>
        <Link to={to} className="font-sans text-[12.5px] font-semibold">
          {linkLabel}
        </Link>
      </div>
      {children}
    </Card>
  );
}

export function DateTile({ iso, size = 46 }: { iso: string; size?: number }) {
  const d = new Date(iso);
  return (
    <div style={{ width: size }} className="sky-tile shrink-0 rounded-xl py-1 text-center font-display leading-tight">
      <p className="text-[15px] font-extrabold">{String(d.getDate()).padStart(2, '0')}</p>
      <p className="text-[10.5px] font-bold opacity-80">{d.toLocaleString(undefined, { month: 'short' }).toUpperCase()}</p>
    </div>
  );
}

const Muted = ({ children }: { children: React.ReactNode }) => <p className="font-sans text-[12.5px] font-medium text-faint">{children}</p>;

/** Wide screens only (≥1200px): this week's events, people to connect with, and new jobs. */
export function RightRail() {
  const { data: eventsData } = useEventsQuery();
  const now = Date.now();
  const events = (eventsData?.pages[0]?.data ?? []).filter((e) => new Date(e.startAt).getTime() >= now - 3_600_000).slice(0, 3);

  const { data: jobsData } = useJobsQuery();
  const jobs = (jobsData?.pages[0]?.data ?? []).slice(0, 3);

  const { data: discoverData } = useDiscoverQuery();
  const people = (discoverData?.pages[0]?.data ?? []).filter((p) => p.status === 'none').slice(0, 3);
  const connect = useSendConnectionRequestMutation();

  return (
    <aside className={`stagger sticky hidden w-[290px] shrink-0 flex-col gap-4 rail:flex ${import.meta.env.VITE_PREVIEW === 'true' ? 'top-[128px]' : 'top-[84px]'}`} aria-label="Highlights">
      <RailCard title="Coming up" to="/app/events" linkLabel="All events">
        {events.length === 0 ? (
          <Muted>No upcoming events yet.</Muted>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0">
              <DateTile iso={ev.startAt} />
              <div className="min-w-0">
                <p className="truncate font-display text-[13.5px] font-bold text-ink">{ev.title}</p>
                <p className="truncate font-sans text-[12px] font-medium text-muted">
                  {ev.myStatus === 'GOING' ? <span className="font-semibold text-success">You're going</span> : <><AnimatedNumber value={ev.goingCount} /> going</>}
                  {ev.location ? ` · ${ev.location}` : ''}
                </p>
              </div>
            </div>
          ))
        )}
      </RailCard>

      <RailCard title="People you may know" to="/app/network" linkLabel="More">
        {people.length === 0 ? (
          <Muted>You're connected with everyone we'd suggest.</Muted>
        ) : (
          people.map((p) => {
            const sent = connect.isSuccess && connect.variables === p.id;
            return (
              <div key={p.id} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                <PersonLink userId={p.id}>
                  <Avatar src={p.avatar} alt="" size={38} />
                </PersonLink>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[13.5px] font-bold text-ink">
                    <PersonLink userId={p.id}>{p.name}</PersonLink>
                  </p>
                  <p className="truncate font-sans text-[12px] font-medium text-muted">{p.title || `${p.department} · Class of ${p.gradYear}`}</p>
                </div>
                <button
                  type="button"
                  aria-label={sent ? `Request sent to ${p.name}` : `Connect with ${p.name}`}
                  disabled={sent || (connect.isPending && connect.variables === p.id)}
                  onClick={() => connect.mutate(p.id)}
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/80 bg-white/70 text-primary-dark transition duration-150 hover:bg-primary-tint active:scale-90 disabled:cursor-default"
                >
                  {sent ? <IconCheck size={18} stroke={2} className="animate-pop" aria-hidden /> : <IconUserPlus size={18} stroke={1.8} aria-hidden />}
                </button>
              </div>
            );
          })
        )}
      </RailCard>

      <RailCard title="New jobs" to="/app/jobs" linkLabel="Job board">
        {jobs.length === 0 ? (
          <Muted>No jobs posted yet.</Muted>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0">
              <p className="truncate font-display text-[13.5px] font-bold text-ink">{job.title}</p>
              <p className="truncate font-sans text-[12px] font-medium text-muted">
                {job.company} · posted by {job.postedBy.name.split(' ')[0]}
              </p>
            </div>
          ))
        )}
      </RailCard>
    </aside>
  );
}
