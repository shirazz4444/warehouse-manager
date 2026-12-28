"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import { useApiSubmit } from "@/hooks/useApiSubmit";

type Props = {
  label: string;
  busyLabel?: string;
  url: string;
  method?: "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  variant?: "primary" | "secondary" | "constructive" | "destructive";
  size?: "md" | "sm" | "xs";
  disabled?: boolean;
  title?: string;
  // asks "are you sure?" in a dialog before sending anything
  confirm?: { title: string; message: string; confirmLabel?: string };
  // where to go afterwards instead of just refreshing the page (e.g. after a delete)
  redirectTo?: string;
  // stretch to the width of the container, for buttons stacked in a column next to other buttons
  fullWidth?: boolean;
};

// one button for every "do this thing to that record" action (send, approve, receive, cancel, pay, void, delete, ...)
export default function ActionButton({
  label,
  busyLabel = "Working...",
  url,
  method = "POST",
  body,
  variant = "primary",
  size = "md",
  disabled,
  title,
  confirm,
  redirectTo,
  fullWidth,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, error, run, reset } = useApiSubmit();

  async function perform() {
    const result = await run(url, method, body);
    if (!result.ok) return;
    setOpen(false);
    if (redirectTo) router.push(redirectTo);
    else router.refresh();
  }

  function onClick() {
    if (confirm) {
      reset();
      setOpen(true);
    } else {
      void perform();
    }
  }

  return (
    <span
      className={
        fullWidth
          ? "flex w-full flex-col gap-1"
          : "inline-flex flex-col items-start gap-1"
      }
    >
      <Button
        variant={variant}
        size={size}
        className={fullWidth ? "w-full" : undefined}
        disabled={disabled || (loading && !confirm)}
        title={title}
        onClick={onClick}
      >
        {loading && !confirm ? busyLabel : label}
      </Button>

      {!confirm && error && (
        <p
          role="alert"
          className="max-w-56 whitespace-normal text-xs text-destructive"
        >
          {error}
        </p>
      )}

      {confirm && (
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          title={confirm.title}
        >
          <div className="flex flex-col gap-4">
            {error && <Alert>{error}</Alert>}
            <p>{confirm.message}</p>
            <div className="flex gap-3">
              <Button
                variant={variant === "primary" ? "primary" : variant}
                disabled={loading}
                onClick={perform}
              >
                {loading
                  ? busyLabel
                  : (confirm.confirmLabel ?? "Yes, continue")}
              </Button>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Go back
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </span>
  );
}
