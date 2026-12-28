"use client";

import { useState } from "react";
import Alert from "@/components/ui/Alert";
import ActionButton from "@/components/ui/ActionButton";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import CredentialsPanel from "@/components/users/CredentialsPanel";
import UserFormDialog, {
  type UserItem,
} from "@/components/users/UserFormDialog";
import { useApiSubmit } from "@/hooks/useApiSubmit";

type Props = {
  user: UserItem;
  viewerId: string;
};

export default function UserActions({ user, viewerId }: Props) {
  const [resetOpen, setResetOpen] = useState(false);
  const [password, setPassword] = useState<string | null>(null);
  const { loading, error, run, reset } = useApiSubmit();
  const isSelf = user.id === viewerId;

  function openReset() {
    reset();
    setPassword(null);
    setResetOpen(true);
  }

  async function resetPassword() {
    const result = await run<{ temporaryPassword: string }>(
      `/api/users/${encodeURIComponent(user.id)}/reset-password`,
      "POST",
    );
    if (result.ok) setPassword(result.data.temporaryPassword);
  }

  return (
    <div className="flex flex-col items-stretch gap-1">
      <UserFormDialog mode="edit" user={user} viewerId={viewerId} />
      {!isSelf && (
        <ActionButton
          fullWidth
          label={user.isActive ? "Deactivate" : "Activate"}
          url={`/api/users/${encodeURIComponent(user.id)}/active`}
          method="PATCH"
          body={{ active: !user.isActive }}
          variant={user.isActive ? "destructive" : "constructive"}
          size="xs"
        />
      )}
      <Button variant="secondary" size="xs" onClick={openReset}>
        Reset Password
      </Button>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={password ? "Password reset" : "Reset password"}
      >
        {password ? (
          <div className="flex flex-col gap-4">
            <CredentialsPanel email={user.email} password={password} />
            <Button onClick={() => setResetOpen(false)} className="self-start">
              Done
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {error && <Alert>{error}</Alert>}
            <p className="text-wrap">
              Reset the password for {user.fullName}? A new password
              will be generated, and the current one will stop working.
            </p>
            <div className="flex gap-3">
              <Button disabled={loading} onClick={resetPassword}>
                {loading ? "Resetting..." : "Reset password"}
              </Button>
              <Button variant="secondary" onClick={() => setResetOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
