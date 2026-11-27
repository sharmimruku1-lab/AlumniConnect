import { IconBriefcase, IconCircleCheck, IconExternalLink, IconPlus } from '@tabler/icons-react';
import { PersonLink } from '@/components/PersonLink';
import { type FormEvent, useState } from 'react';
import { Avatar, Button, Card, CardTitle, EmptyState, Field, Input, Select, Textarea, PageHeader, SkeletonList } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  type ApiJobPost,
  type JobType,
  useCreateJobMutation,
  useDeleteJobMutation,
  useJobsQuery,
  useReferralRequestsQuery,
  useRequestReferralMutation,
} from './jobsApi';

const JOB_TYPE_LABEL: Record<JobType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  INTERNSHIP: 'Internship',
  CONTRACT: 'Contract',
};

/** Module 11 (Jobs & Referrals) from the SRS: post a job, browse the board, request a referral. */
export function JobsScreen() {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useJobsQuery();
  const createJob = useCreateJobMutation();
  const [composerOpen, setComposerOpen] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const jobs = data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <>
      <PageHeader
        title="Jobs and referrals"
        subtitle="Openings shared by alumni. Ask the poster for a referral in one click."
        actions={
          <Button variant={composerOpen ? 'secondary' : 'primary'} onClick={() => setComposerOpen((v) => !v)}>
            {composerOpen ? 'Cancel' : (<><IconPlus size={16} stroke={2.2} aria-hidden />Post a job</>)}
          </Button>
        }
      />

      {composerOpen && (
        <JobComposer
          isPending={createJob.isPending}
          onSubmit={(input) => createJob.mutate(input, { onSuccess: () => setComposerOpen(false) })}
        />
      )}

      {isLoading ? (
        <SkeletonList variant="post" count={3} />
      ) : jobs.length === 0 ? (
        <EmptyState icon={IconBriefcase}>No jobs yet. Know of an opening? Post it for fellow alumni.</EmptyState>
      ) : (
        <div className="stagger flex flex-col gap-3.5">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              isOwner={job.postedBy.id === currentUserId}
              expanded={expandedJobId === job.id}
              onToggleExpand={() => setExpandedJobId((id) => (id === job.id ? null : job.id))}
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

function JobComposer({
  onSubmit,
  isPending,
}: {
  onSubmit: (input: {
    title: string;
    company: string;
    location?: string;
    type: JobType;
    description: string;
    applyUrl?: string;
  }) => void;
  isPending: boolean;
}) {
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState<JobType>('FULL_TIME');
  const [description, setDescription] = useState('');
  const [applyUrl, setApplyUrl] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !company.trim() || !description.trim()) return;
    onSubmit({
      title: title.trim(),
      company: company.trim(),
      location: location.trim() || undefined,
      type,
      description: description.trim(),
      applyUrl: applyUrl.trim() || undefined,
    });
  }

  return (
    <Card strong className="animate-fade-down p-5">
      <div className="mb-3.5">
        <CardTitle>Post a job</CardTitle>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Software Engineer" />
          </Field>
          <Field label="Company">
            <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Corp" />
          </Field>
          <Field label="Location">
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Dhaka (optional)" />
          </Field>
          <Field label="Type">
            <Select value={type} onChange={(e) => setType(e.target.value as JobType)}>
              {Object.entries(JOB_TYPE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Description">
          <Textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Role responsibilities, requirements..."
          />
        </Field>
        <Field label="Apply link">
          <Input value={applyUrl} onChange={(e) => setApplyUrl(e.target.value)} placeholder="https://... (optional)" />
        </Field>
        <Button type="submit" className="self-start px-5 py-2.5" disabled={isPending}>
          {isPending ? 'Posting…' : 'Post job'}
        </Button>
      </form>
    </Card>
  );
}

function JobCard({
  job,
  isOwner,
  expanded,
  onToggleExpand,
}: {
  job: ApiJobPost;
  isOwner: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const deleteJob = useDeleteJobMutation();
  const requestReferral = useRequestReferralMutation();
  const [requestSent, setRequestSent] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const { data: referralRequests } = useReferralRequestsQuery(isOwner && expanded ? job.id : null);

  function handleRequestReferral() {
    setRequestError(null);
    requestReferral.mutate(
      { jobId: job.id, message: message.trim() || `I'd love a referral for ${job.title}.` },
      {
        onSuccess: () => setRequestSent(true),
        onError: (err) => setRequestError(err instanceof ApiError ? err.message : 'Something went wrong'),
      },
    );
  }

  return (
    <Card interactive className="p-5">
      <div className="flex items-start gap-3">
        <PersonLink userId={job.postedBy.id}><Avatar src={job.postedBy.avatar} alt={job.postedBy.name} size={40} /></PersonLink>
        <div className="flex-1">
          <p className="font-display text-[16px] font-extrabold text-ink">{job.title}</p>
          <p className="font-sans text-xs font-medium text-muted">
            {job.company} · {job.location ?? 'Remote/Unspecified'} · {JOB_TYPE_LABEL[job.type]}
          </p>
          <p className="mt-0.5 font-sans text-[11.5px] font-medium text-faint">Posted by <PersonLink userId={job.postedBy.id}>{job.postedBy.name}</PersonLink></p>
        </div>
        {isOwner && (
          <Button variant="secondary" className="px-3 py-1.5 text-danger" onClick={() => deleteJob.mutate(job.id)}>
            Delete
          </Button>
        )}
      </div>

      <p className="mt-3 whitespace-pre-wrap font-sans text-[14px] leading-relaxed text-ink">{job.description}</p>

      {job.applyUrl && (
        <a
          href={job.applyUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block font-sans text-xs font-bold text-primary-dark underline-offset-2 hover:underline"
        >
          <span className="inline-flex items-center gap-1">Apply on their site <IconExternalLink size={14} stroke={2} aria-hidden /></span>
        </a>
      )}

      <div className="mt-3 flex items-center gap-2">
        {isOwner ? (
          <Button variant="tint" className="px-3.5 py-2" onClick={onToggleExpand}>
            {expanded ? 'Hide referral requests' : 'View referral requests'}
          </Button>
        ) : requestSent ? (
          <p className="inline-flex items-center gap-1 font-sans text-[13px] font-semibold text-success"><IconCircleCheck size={16} stroke={2} aria-hidden />Referral request sent</p>
        ) : (
          <>
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Optional note to the poster..."
              className="flex-1 py-2"
            />
            <Button
              variant="tint"
              className="px-3.5 py-2"
              onClick={handleRequestReferral}
              disabled={requestReferral.isPending}
            >
              Request referral
            </Button>
          </>
        )}
      </div>
      {requestError && <p className="mt-1.5 font-sans text-xs font-semibold text-danger">{requestError}</p>}

      {isOwner && expanded && (
        <div className="mt-3 border-t border-line pt-3">
          {!referralRequests || referralRequests.length === 0 ? (
            <p className="font-sans text-xs font-medium text-faint">No referral requests yet.</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {referralRequests.map((r) => (
                <div key={r.id} className="flex items-center gap-2.5">
                  <PersonLink userId={r.requester.id}><Avatar src={r.requester.avatar} alt={r.requester.name} size={28} /></PersonLink>
                  <div>
                    <p className="font-display text-xs font-bold text-ink"><PersonLink userId={r.requester.id}>{r.requester.name}</PersonLink></p>
                    <p className="font-sans text-[11.5px] font-medium text-muted">{r.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
