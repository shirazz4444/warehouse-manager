"use client";

import { useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import ProductThumb from "@/components/products/ProductThumb";
import { callApi } from "@/lib/apiClient";

const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

type Props = {
  productId: string;
  productName: string;
  imageUrl: string | null;
};

// a product has one image: uploading a new one replaces the old
export default function ProductImageDialog({ productId, productName, imageUrl }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setError(null);
    if (!TYPES.includes(file.type) || file.size === 0 || file.size > MAX_BYTES) {
      setError("Use a JPEG, PNG, or WebP image of 2 MB or less.");
      return;
    }

    setBusy(true);
    try {
      const form = new FormData();
      form.set("image", file);
      const res = await fetch(`/api/products/${encodeURIComponent(productId)}/image`, {
        method: "POST",
        body: form,
      });
      const body = await res.json();
      if (!body.success) setError(body.error.message);
      else router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    }
    setBusy(false);
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const result = await callApi(`/api/products/${encodeURIComponent(productId)}/image`, "DELETE");
    if (!result.ok) setError(result.message);
    else router.refresh();
    setBusy(false);
  }

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {imageUrl ? "Change Image" : "Add Image"}
      </Button>

      <Dialog open={open} onClose={() => setOpen(false)} title={`${productName} image`}>
        <div className="flex flex-col gap-4">
          {error && <Alert>{error}</Alert>}

          <div className="flex items-center gap-4">
            <ProductThumb url={imageUrl} name={productName} size={160} />
            {imageUrl && (
              <Button variant="destructive" size="sm" disabled={busy} onClick={remove}>
                Remove image
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`image-${productId}`} className="text-sm font-medium">
              {imageUrl ? "Replace image" : "Upload image"}
            </label>
            <input
              id={`image-${productId}`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={onChange}
              className="text-sm file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-2 file:text-primary-foreground disabled:opacity-60"
            />
            <p className="text-xs text-muted-foreground">JPEG, PNG, or WebP, up to 2 MB.</p>
            {busy && (
              <p role="status" className="text-sm text-muted-foreground">
                Working...
              </p>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
