import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";

/**
 * Sign-out with a confirmation step. Render `dialog` once and call `ask()`
 * from any sign-out button.
 */
export function useSignOut(redirectTo: string) {
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    await logout(redirectTo);
    setBusy(false);
    setOpen(false);
  }

  const dialog = (
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogContent showCloseButton={false} className="sm:max-w-sm p-6 gap-0 rounded-2xl">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/10 text-red-600 dark:text-red-400">
          <LogOut className="h-5 w-5" />
        </div>
        <DialogTitle className="text-lg font-semibold">Sign out?</DialogTitle>
        <DialogDescription className="mt-1.5">You'll need to sign in again to continue.</DialogDescription>
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            disabled={busy}
            className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            autoFocus
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-70"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign out
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );

  return { ask: () => setOpen(true), dialog };
}
