import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";

interface ImagePickerProps {
  file: File | null;
  onChange: (file: File | null) => void;
  label?: string;
}

interface Preview {
  file: File;
  url: string;
}

export function ImagePicker({ file, onChange, label = "Add image" }: ImagePickerProps) {
  const id = useId();
  const [preview, setPreview] = useState<Preview | null>(null);
  const urlRef = useRef<string | null>(null);
  const url = preview && preview.file === file ? preview.url : null;

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const select = (next: File | null) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const nextUrl = next ? URL.createObjectURL(next) : null;
    urlRef.current = nextUrl;
    setPreview(next && nextUrl ? { file: next, url: nextUrl } : null);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      {url ? (
        <div className="border-border relative overflow-hidden rounded-2xl border">
          <img src={url} alt="Selected" className="max-h-80 w-full object-cover" />
          <button
            type="button"
            onClick={() => select(null)}
            className="absolute top-2 right-2 rounded-full bg-black/60 p-1.5 text-white backdrop-blur transition hover:bg-black/80"
            aria-label="Remove image"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
      <label
        htmlFor={id}
        className="text-accent focus-within:ring-accent hover:bg-accent-soft inline-flex w-fit cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition focus-within:ring-2"
      >
        <ImagePlus className="h-4 w-4" aria-hidden="true" />
        {label}
        <input
          id={id}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            select(event.target.files?.[0] ?? null);
            event.target.value = "";
          }}
        />
      </label>
    </div>
  );
}
