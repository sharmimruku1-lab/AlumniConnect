import { Link } from 'react-router-dom';
import { Card } from '@/components/ui';
import { upcomingEvents } from '@/lib/mockData';
import { useJobsQuery } from '@/features/jobs/jobsApi';

/** Hidden below the `rail` breakpoint (1200px), per the prototype's `showRightRail`. */
export function RightRail() {
  const { data } = useJobsQuery();
  const jobPosts = (data?.pages[0]?.data ?? []).slice(0, 3);

  return (
    <div className="hidden w-[280px] shrink-0 flex-col gap-3.5 rail:sticky rail:top-20 rail:flex">
      <Card className="p-4">
        <p className="mb-2.5 font-display text-[13px] font-bold text-ink">Upcoming events</p>
        <div className="flex flex-col">
          {upcomingEvents.map((ev, i) => (
            <div key={i} className="flex gap-2.5 border-t border-line py-2 first:border-t-0 first:pt-0">
              <div className="flex h-[42px] w-[42px] shrink-0 flex-col items-center justify-center rounded-[9px] bg-primary-tint">
                <span className="font-display text-[11px] font-extrabold leading-none text-primary">
                  {ev.day}
                </span>
                <span className="font-display text-[8.5px] font-bold text-primary">{ev.month}</span>
              </div>
              <div>
                <p className="font-display text-[12.5px] font-bold text-ink">{ev.title}</p>
                <p className="font-sans text-[11.5px] font-medium text-muted">{ev.meta}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <p className="font-display text-[13px] font-bold text-ink">Job &amp; referral board</p>
          <Link to="/app/jobs" className="font-sans text-[11.5px] font-bold text-primary">
            See all
          </Link>
        </div>
        {jobPosts.length === 0 ? (
          <p className="font-sans text-[11.5px] font-medium text-faint">No jobs posted yet.</p>
        ) : (
          jobPosts.map((job) => (
            <div key={job.id} className="border-t border-line py-2.5 first:border-t-0 first:pt-0">
              <p className="font-display text-[12.5px] font-bold text-ink">{job.title}</p>
              <p className="font-sans text-[11.5px] font-medium text-muted">
                {job.company} · {job.location ?? 'Remote/Unspecified'}
              </p>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
