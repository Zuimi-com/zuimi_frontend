"use client";

import { Loader2, X } from "lucide-react";
import { ReactNode, useEffect, useId, useRef } from "react";

import { errorText } from "@/lib/viewer/api";
import { initials } from "@/lib/viewer/format";

export function Dialog({
  title,
  onClose,
  roomy = false,
  children,
}: {
  title: string;
  onClose: () => void;
  roomy?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={roomy ? "roomy" : undefined}
      onClose={onClose}
      onClick={(event) => {
        // The dialog's own padding belongs to its content, so check the edges.
        if (event.target !== ref.current) return;
        const box = ref.current.getBoundingClientRect();
        const inside =
          event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        if (!inside) ref.current.close();
      }}
    >
      <div className="mb-4 flex items-center gap-3">
        <h2 id={id} className="h2 grow">
          {title}
        </h2>
        <button type="button" className="icon -mr-2.5" aria-label="Close" onClick={() => ref.current?.close()}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Avatar({ name, src, size = 36 }: { name: string; src?: string | null; size?: number }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }} aria-hidden="true">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function Art({ src, className = "", alt = "" }: { src: string | null | undefined; className?: string; alt?: string }) {
  return (
    <span className={`art ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt={alt} loading="lazy" />}
    </span>
  );
}

export const Spinner = ({ size = 18 }: { size?: number }) => <Loader2 size={size} className="spin" aria-hidden="true" />;

export const Loading = ({ label = "Loading…" }: { label?: string }) => (
  <p role="status" className="mut flex items-center gap-2 py-8">
    <Spinner /> {label}
  </p>
);

export function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="note my-4 flex flex-wrap items-center gap-3">
      <span className="grow">{errorText(error)}</span>
      <button type="button" className="btn sm" onClick={retry}>
        Try again
      </button>
    </div>
  );
}

/** Shows loading and failure the same way everywhere, then the content. */
export function Loaded<T>({
  query,
  children,
}: {
  query: { data: T | undefined; isPending: boolean; error: unknown; refetch: () => unknown };
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <LoadError error={query.error} retry={() => void query.refetch()} />;
  return <Loading />;
}

export const FormError = ({ children }: { children: ReactNode }) =>
  children ? (
    <p role="alert" className="err">
      {children}
    </p>
  ) : null;

export function More({ query }: { query: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown } }) {
  if (!query.hasNextPage) return null;
  return (
    <button type="button" className="btn sm mt-4" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
      {query.isFetchingNextPage ? "Loading…" : "Show more"}
    </button>
  );
}
