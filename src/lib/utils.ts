import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function resolveBackendUploadUrl(url?: string): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return trimmed;
  }

  const backendBase = (
    process.env.NEXT_PUBLIC_API_URL || "https://hrmsbackend-z7do.onrender.com/api/v1"
  )
    .replace(/\/api\/v1\/?$/, "")
    .replace(/\/+$/, "");

  const localUploadMatch = trimmed.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/.*)$/i);
  if (localUploadMatch?.[1]) {
    return `${backendBase}${localUploadMatch[1]}`;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${backendBase}${cleanPath}`;
}

export function resolveBackendDownloadUrl(url?: string, filename?: string): string {
  const resolved = resolveBackendUploadUrl(url);
  if (!resolved || resolved.startsWith("data:") || resolved.startsWith("blob:")) {
    return resolved;
  }
  if (!resolved.includes("/uploads/")) {
    return resolved;
  }
  const sep = resolved.includes("?") ? "&" : "?";
  const filenameParam = filename ? `&filename=${encodeURIComponent(filename)}` : "";
  return `${resolved}${sep}download=1${filenameParam}`;
}

export async function openOrDownloadProtectedFile(
  apiPath: string,
  token: string | null,
  filename: string,
  download = false,
  fallbackUrl?: string
): Promise<void> {
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || "https://hrmsbackend-z7do.onrender.com/api/v1"
  ).replace(/\/+$/, "");

  try {
    const res = await fetch(`${apiBase}${apiPath}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    if (download) {
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename || "document";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      window.open(blobUrl, "_blank", "noopener,noreferrer");
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    if (fallbackUrl) {
      window.open(fallbackUrl, "_blank", "noopener,noreferrer");
    } else {
      throw err;
    }
  }
}
