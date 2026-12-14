import { ArrowRight, Clock } from 'lucide-react';
import type { OrderStatusHistory } from '../types';
import { formatDateTime } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface OrderTimelineProps {
  history: OrderStatusHistory[];
}

export function OrderTimeline({ history }: OrderTimelineProps) {
  if (history.length === 0) {
    return (
      <p className="text-sm text-zinc-500 py-4 text-center">No status history recorded yet.</p>
    );
  }

  return (
    <div className="divide-y divide-zinc-100">
      {history.map((entry) => (
        <div key={entry.id} className="py-3 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              {entry.from_status ? (
                <>
                  <StatusBadge status={entry.from_status} size="sm" />
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
                </>
              ) : null}
              <StatusBadge status={entry.to_status} size="sm" />
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-zinc-500 tabular-nums">
              <Clock className="h-3 w-3" />
              {formatDateTime(entry.created_at)}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-600">
            <span className="font-medium text-zinc-800">
              {entry.changed_by_name || 'System'}
            </span>
            <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
              {entry.changed_by_role}
            </span>
            {entry.note && <span className="text-zinc-500">• {entry.note}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

