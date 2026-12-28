"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/fields/TextField";
import { useApiData } from "@/hooks/useApiData";

export type PickedCustomer = { id: string; name: string; email: string };

type Props = {
  value: PickedCustomer | null;
  onChange: (customer: PickedCustomer | null) => void;
  error?: string;
};

// finds a customer by typing part of their name, email, or phone
export default function CustomerPicker({ value, onChange, error }: Props) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");

  // wait for a short pause in typing before searching
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, loading, error: loadError } = useApiData<{ items: PickedCustomer[] }>(
    value || !query ? null : `/api/customers?search=${encodeURIComponent(query)}&limit=8`,
  );

  if (value) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Customer</span>
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3">
          <div>
            <p className="font-medium">{value.name}</p>
            <p className="text-sm text-muted-foreground">{value.email}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="ml-auto"
            onClick={() => {
              onChange(null);
              setText("");
              setQuery("");
            }}
          >
            Change
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <TextField
        id="customerSearch"
        label="Customer"
        placeholder="Search by name, email, or phone"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
        error={error}
      />

      {loading && <p className="text-sm text-muted-foreground">Searching...</p>}
      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      )}
      {data && data.items.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No customers match. Add them on the{" "}
          <Link href="/customers" className="text-primary hover:underline">
            Customers page
          </Link>{" "}
          first.
        </p>
      )}
      {data && data.items.length > 0 && (
        <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
          {data.items.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onChange({ id: c.id, name: c.name, email: c.email })}
                className="flex w-full cursor-pointer flex-col px-3 py-2 text-left hover:bg-primary/10"
              >
                <span className="font-medium">{c.name}</span>
                <span className="text-sm text-muted-foreground">{c.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
