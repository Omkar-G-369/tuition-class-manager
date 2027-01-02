'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
export function TimetableDeleteConfirm({ action, batchId, slotId, label, confirmText }: { action: (data: FormData) => void | Promise<void>; batchId: string; slotId: string; label: string; confirmText: string }) {
 const [confirm,setConfirm]=useState(false);
 return <form action={action} onSubmit={event=>{if(!confirm){event.preventDefault();if(window.confirm(confirmText))setConfirm(true)}}} className="mt-3">
  <input type="hidden" name="batchId" value={batchId}/><input type="hidden" name="slotId" value={slotId}/>
  <Button type="submit" variant="danger">{label}</Button>
 </form>;
}
