'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

export function ReadButton({ id }: { id?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  function markRead() {
    setFailed(false);
    start(async () => {
      try {
        const response = await fetch('/api/v1/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(id ? { id } : { markAll: true }),
        });
        if (!response.ok) throw new Error();
        router.refresh();
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <div>
      <button type="button" onClick={markRead} disabled={pending}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
        {pending ? 'Saving…' : id ? 'Mark as read' : 'Mark all as read'}
      </button>
      {failed && <p role="alert" className="text-sm text-rose-700">Could not save. Please retry.</p>}
    </div>
  );
}
