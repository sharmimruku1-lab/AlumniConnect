import { useState } from 'react';
import { IconCircleCheck, IconFlag, IconTrash } from '@tabler/icons-react';
import { Button, Card, Chip, EmptyState, SkeletonList } from '@/components/ui';
import { type ApiModerationItem, useDismissReportMutation, useModerationQueueQuery, useRemoveReportedPostMutation } from './adminApi';

/**
 * Department admin: every open report in the department — its department feed
 * and all its batch feeds. Batch moderators handle their own batch's reports
 * too; whoever acts first closes it.
 */
export function ReportsPanel() {
  const { data = [], isLoading } = useModerationQueueQuery();
  if (isLoading) return <SkeletonList variant="post" count={2} />;
  if (data.length === 0) {
    return (
      <Card className="p-2">
        <EmptyState icon={IconCircleCheck}>No open reports. Members report posts from the post menu.</EmptyState>
      </Card>
    );
  }
  return (
    <div className="stagger flex flex-col gap-3">
      {data.map((r) => (
        <ReportCard key={r.id} report={r} />
      ))}
    </div>
  );
}

function ReportCard({ report }: { report: ApiModerationItem }) {
  const dismiss = useDismissReportMutation();
  const remove = useRemoveReportedPostMutation();
  const [confirm, setConfirm] = useState(false);
  const busy = dismiss.isPending || remove.isPending;
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="red" icon={IconFlag}>{report.reason}</Chip>
        <Chip tone="gray">{report.feed}</Chip>
        <span className="font-sans text-[12.5px] font-medium text-muted">reported by {report.reportedBy}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words rounded-2xl border border-primary-tint bg-white/70 p-3.5 font-sans text-[14px] leading-relaxed text-ink">
        {report.post.text}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {confirm ? (
          <>
            <Button variant="danger" className="px-4 py-2" disabled={busy} onClick={() => remove.mutate(report.id)}>
              <IconTrash size={16} stroke={1.9} aria-hidden />
              Confirm remove
            </Button>
            <Button variant="ghost" className="px-4 py-2" onClick={() => setConfirm(false)}>Cancel</Button>
          </>
        ) : (
          <Button variant="danger" className="px-4 py-2" onClick={() => setConfirm(true)}>
            <IconTrash size={16} stroke={1.9} aria-hidden />
            Remove post
          </Button>
        )}
        <Button variant="secondary" className="px-4 py-2" disabled={busy} onClick={() => dismiss.mutate(report.id)}>
          Keep it (dismiss)
        </Button>
      </div>
    </Card>
  );
}
