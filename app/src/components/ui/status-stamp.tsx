type Status =
  | 'open'
  | 'exploring'
  | 'decided'
  | 'stalled'
  | 'archived'
  | 'reopened'
  | 'initiating'
  | 'deliberating'
  | 'voting'
  | 'closed'
  | 'granted'
  | 'revoked'
  | 'invited'
  | 'active'
  | 'departed'
  | 'in_session'
  | 'in_recess';

const labels: Record<Status, string> = {
  open: 'Open',
  exploring: 'Exploring',
  decided: 'Decided',
  stalled: 'Stalled',
  archived: 'Archived',
  reopened: 'Reopened',
  initiating: 'Initiating',
  deliberating: 'Deliberating',
  voting: 'Voting',
  closed: 'Closed',
  granted: 'Granted',
  revoked: 'Revoked',
  invited: 'Invited',
  active: 'Active',
  departed: 'Departed',
  in_session: 'In session',
  in_recess: 'In recess',
};

export function StatusStamp({ status }: { status: Status }) {
  return (
    <span className="ic-stamp" data-status={status}>
      {labels[status]}
    </span>
  );
}
export type { Status };
