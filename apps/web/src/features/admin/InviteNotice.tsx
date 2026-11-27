export type Invite = { email: string; devInviteLink?: string };

/** Shown after an admin is invited (or sent a new password link): the link itself went by email. */
export function InviteNotice({ invite, onDismiss }: { invite: Invite; onDismiss: () => void }) {
  return (
    <div className="mb-4 rounded-[14px] border border-success-line bg-success-tint p-3.5 font-sans text-[13px] text-ink">
      <p className="font-bold">Invitation emailed to {invite.email}</p>
      <p className="mt-1 text-xs text-muted">
        They have 7 days to open the link in the email and choose their own password. If it doesn&apos;t arrive, use &quot;Send new
        password link&quot; next to their name.
      </p>
      {invite.devInviteLink && (
        <p className="mt-2 break-all text-xs text-muted">
          Email is in <b>console mode</b> here, so nothing was really sent. Use this link instead:{' '}
          <a href={invite.devInviteLink} className="font-bold text-primary-dark underline">
            {invite.devInviteLink}
          </a>
        </p>
      )}
      <button type="button" onClick={onDismiss} className="mt-1.5 cursor-pointer border-none bg-transparent p-0 text-xs font-bold text-primary-dark">
        Dismiss
      </button>
    </div>
  );
}
