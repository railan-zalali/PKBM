"use client";

export interface CompressedUpload {
  file: File;
  originalBytes: number;
  compressedBytes: number;
  wasCompressed: boolean;
}

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_DIMENSION = 1600;

/**
 * Compresses image files (JPG/PNG/WebP) client-side using HTML5 Canvas so mobile
 * camera photos (4-10 MB) shrink to ~150-400 KB before uploading (PRD §5.2A & §8.3).
 * PDFs pass through unchanged after checking the 2 MB size cap.
 */
export async function compressDocumentFile(file: File): Promise<CompressedUpload> {
  const originalBytes = file.size;

  if (file.type === "application/pdf") {
    if (file.size > MAX_BYTES) {
      throw new Error("Ukuran file PDF maksimal 2 MB.");
    }
    return {
      file,
      originalBytes,
      compressedBytes: file.size,
      wasCompressed: false,
    };
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Format berkas harus JPG, PNG, WebP, atau PDF.");
  }

  // Small images already under 350 KB don't need recompression
  if (file.size <= 350 * 1024) {
    return {
      file,
      originalBytes,
      compressedBytes: file.size,
      wasCompressed: false,
    };
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal membaca gambar untuk kompresi."));
      el.src = imageUrl;
    });

    const scale = Math.min(
      1,
      MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1),
    );
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser tidak mendukung kompresi gambar.");
    }
    // Fill white background in case PNG has transparency
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.8, 0.65, 0.5];
    let blob: Blob | null = null;
    for (const q of qualities) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", q),
      );
      if (blob && blob.size <= MAX_BYTES) break;
    }

    if (!blob || blob.size > MAX_BYTES) {
      throw new Error("Gambar masih melebihi 2 MB setelah kompresi. Gunakan foto beresolusi lebih kecil.");
    }

    const baseName = file.name.replace(/\.[^.]+$/, "");
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      originalBytes,
      compressedBytes: compressedFile.size,
      wasCompressed: true,
    };
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
