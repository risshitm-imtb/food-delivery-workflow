import { Check, Circle, XCircle } from 'lucide-react';
import type { OrderStatus, OrderStatusHistory } from '../types';
import { formatTimeOnly } from '../utils/format';
import { ORDER_STATUS_META, WORKFLOW_STEPS } from '../utils/orderStatus';

interface OrderWorkflowTrackerProps {
  currentStatus: OrderStatus;
  history: OrderStatusHistory[];
  cancellationReason?: string | null;
}

export function OrderWorkflowTracker({
  currentStatus,
  history,
  cancellationReason,
}: OrderWorkflowTrackerProps) {
  const isCancelled = currentStatus === 'CANCELLED';

  const timestampByStatus = new Map<OrderStatus, string>();
  for (const entry of history) {
    if (!timestampByStatus.has(entry.to_status)) {
      timestampByStatus.set(entry.to_status, entry.created_at);
    }
  }

  const currentIndex = WORKFLOW_STEPS.indexOf(currentStatus);

  if (isCancelled) {
    const cancelledAt = timestampByStatus.get('CANCELLED');
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-rose-900">Order Cancelled</h3>
            <p className="mt-0.5 text-sm text-rose-700">
              {cancellationReason || 'This order was cancelled before preparation began.'}
            </p>
            {cancelledAt && (
              <p className="mt-1 text-xs font-medium text-rose-600 tabular-nums">
                Cancelled at {formatTimeOnly(cancelledAt)}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-0">
      {WORKFLOW_STEPS.map((step, index) => {
        const meta = ORDER_STATUS_META[step];
        const isCompleted =
          currentStatus === 'DELIVERED' ? index <= currentIndex : index < currentIndex;
        const isActive = currentStatus !== 'DELIVERED' && index === currentIndex;
        const isLast = index === WORKFLOW_STEPS.length - 1;
        const reachedAt = timestampByStatus.get(step);

        return (
          <div key={step} className="relative flex gap-4 pb-6 last:pb-0">
            {!isLast && (
              <div
                className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${
                  isCompleted ? 'bg-emerald-500' : 'bg-zinc-200'
                }`}
              />
            )}

            <div className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center">
              {isCompleted ? (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs">
                  <Check className="h-4 w-4 stroke-[2.5]" />
                </div>
              ) : isActive ? (
                <div className="relative flex h-7 w-7 items-center justify-center rounded-full bg-orange-600 text-white ring-4 ring-orange-100">
                  <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse" />
                </div>
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-zinc-200 bg-white text-zinc-300">
                  <Circle className="h-2.5 w-2.5 fill-current" />
                </div>
              )}
            </div>

            <div className="flex flex-1 items-start justify-between pt-0.5 gap-2">
              <div>
                <p
                  className={`text-sm font-semibold ${
                    isActive
                      ? 'text-orange-700'
                      : isCompleted
                        ? 'text-zinc-900'
                        : 'text-zinc-400'
                  }`}
                >
                  {meta.label}
                </p>
                <p
                  className={`text-xs mt-0.5 ${
                    isActive || isCompleted ? 'text-zinc-500' : 'text-zinc-400'
                  }`}
                >
                  {meta.description}
                </p>
              </div>
              {reachedAt && (
                <span className="text-xs font-medium text-zinc-500 tabular-nums shrink-0">
                  {formatTimeOnly(reachedAt)}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

