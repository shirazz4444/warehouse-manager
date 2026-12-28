"use client";

import { useState, type SubmitEvent } from "react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/fields/TextField";
import { useApiSubmit } from "@/hooks/useApiSubmit";

export default function ChangePasswordForm() {
  const { loading, error, first, run, fail } = useApiSubmit();
  const [done, setDone] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setDone(false);

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    if (newPassword !== confirmPassword) {
      fail({ confirmPassword: ["The passwords don't match."] });
      return;
    }

    const result = await run("/api/auth/password", "POST", { currentPassword, newPassword });
    if (result.ok) {
      formElement.reset();
      setDone(true);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-md flex-col gap-4">
      {error && <Alert>{error}</Alert>}
      {done && <Alert variant="info">Your password has been changed.</Alert>}

      <TextField
        id="currentPassword"
        name="currentPassword"
        type="password"
        label="Current Password"
        autoComplete="current-password"
        error={first("currentPassword")}
      />
      <TextField
        id="newPassword"
        name="newPassword"
        type="password"
        label="New Password"
        autoComplete="new-password"
        hint="8 to 30 characters, with no spaces."
        error={first("newPassword")}
      />
      <TextField
        id="confirmPassword"
        name="confirmPassword"
        type="password"
        label="Confirm New Password"
        autoComplete="new-password"
        error={first("confirmPassword")}
      />

      <Button type="submit" disabled={loading} className="self-start">
        {loading ? "Saving..." : "Change Password"}
      </Button>
    </form>
  );
}
