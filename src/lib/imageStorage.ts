import "server-only";
import { randomUUID } from "node:crypto";
import { StorageClient } from "@supabase/storage-js";

const BUCKET = "images";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const IMAGE_TYPES: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
};

function bucket() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");

    const client = new StorageClient(`${url.replace(/\/$/, "")}/storage/v1`, {
        apikey: key,
        Authorization: `Bearer ${key}`,
    });
    return client.from(BUCKET);
}

// the caller must check the file's type (IMAGE_TYPES) and size (MAX_IMAGE_BYTES) before calling this
// folder (in path) groups images by what they belong to, e.g. `products/${productId}`
export async function uploadImage(folder: string, file: File): Promise<string> {
    const storage = bucket();
    const path = `${folder}/${randomUUID()}.${IMAGE_TYPES[file.type]}`;

    const { error } = await storage.upload(path, file, { contentType: file.type });
    if (error) throw new Error(`Image upload failed: ${error.message}`);

    return storage.getPublicUrl(path).data.publicUrl;
}

export async function deleteImage(url: string): Promise<void> {
    const marker = `/object/public/${BUCKET}/`;
    const i = url.indexOf(marker);
    if (i === -1) return;

    const { error } = await bucket().remove([decodeURIComponent(url.slice(i + marker.length))]);
    if (error) console.error(error);
}