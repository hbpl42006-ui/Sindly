"use client";

import React, { useEffect, useRef, useState } from "react";
import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "@/lib/api";

interface Props {
  /** Image already saved on the server (edit mode). */
  existingUrl?: string;
  file: File | null;
  onFile: (file: File | null) => void;
  /** Merchant clicked "Remove" on the saved image. */
  removed: boolean;
  onRemoveExisting: (removed: boolean) => void;
  /** 0-100 while uploading, null otherwise. */
  progress: number | null;
}

export function ImageUpload({
  existingUrl,
  file,
  onFile,
  removed,
  onRemoveExisting,
  progress,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) {
      setError("Only JPG, PNG or WEBP images are allowed.");
      return;
    }
    if (f.size > IMAGE_MAX_BYTES) {
      setError("Image is too large. Maximum size is 5 MB.");
      return;
    }
    setError(null);
    onRemoveExisting(false);
    onFile(f);
  };

  const shown = preview || (!removed && existingUrl) || null;
  const uploading = progress !== null;

  return (
    <div className="md:col-span-2">
      <label className="block text-xs font-medium text-slate-600 mb-1">
        Product Image
      </label>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files?.[0]);
        }}
        className={`flex items-center gap-4 rounded-xl border-2 border-dashed p-4 ${
          dragging ? "border-orange-500 bg-orange-50" : "border-slate-300 bg-slate-50"
        }`}
      >
        <div className="relative w-24 h-24 shrink-0 rounded-lg overflow-hidden bg-white border border-slate-200 flex items-center justify-center text-slate-400 text-xs">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt="Product preview" className="w-full h-full object-cover" />
          ) : (
            "No image"
          )}
          {uploading && (
            <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center gap-1">
              <div className="w-6 h-6 rounded-full border-2 border-orange-600 border-t-transparent animate-spin" />
              <span className="text-[11px] font-semibold text-slate-700">{progress}%</span>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm text-slate-700">
            Drag &amp; drop a photo here, or{" "}
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="text-orange-600 font-semibold hover:underline disabled:opacity-60"
            >
              {shown ? "Change Image" : "browse"}
            </button>
          </p>
          <p className="text-xs text-slate-500 mt-0.5">JPG, PNG or WEBP · max 5 MB</p>

          {uploading && (
            <div className="mt-2 h-1.5 w-full max-w-xs rounded bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-orange-600 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {!uploading && (file || (existingUrl && !removed)) && (
            <button
              type="button"
              onClick={() => {
                if (file) onFile(null);
                else onRemoveExisting(true);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="mt-2 text-xs text-red-600 font-medium hover:underline"
            >
              {file ? "Clear selection" : "Remove image"}
            </button>
          )}
          {removed && !file && (
            <p className="mt-2 text-xs text-slate-500">Image will be removed when you save.</p>
          )}
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
