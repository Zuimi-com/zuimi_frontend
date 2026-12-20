"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import PageHead from "@/components/viewer/PageHead";
import { FormError, Loaded } from "@/components/viewer/ui";
import { FormProblem, useForm } from "@/components/viewer/useForm";
import { useCommunityActions, usePost } from "@/lib/viewer/community";
import { useFilms } from "@/lib/viewer/queries";
import type { Post } from "@/lib/viewer/types";

function PostForm({ post, filmId = "" }: { post?: Post; filmId?: string }) {
  const router = useRouter();
  const films = useFilms().data ?? [];
  const { savePost } = useCommunityActions();
  const [film, setFilm] = useState(post?.film.id ?? filmId);
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(post?.body ?? "");
  const [spoiler, setSpoiler] = useState(post?.spoiler ?? false);
  const form = useForm(async () => {
    if (!film) throw new FormProblem("Choose the film you’re writing about.");
    if (!body.trim()) throw new FormProblem("Write something first.");
    const content = { title: title.trim(), body: body.trim(), spoiler };
    const saved = await savePost.mutateAsync(post ? { id: post.id, ...content } : { film, ...content });
    router.replace(`/test/community/posts/${saved.id}`);
  });
  return (
    <form className="stack" onSubmit={form.submit}>
      <label className="field">
        Film
        {post ? (
          <span className="input flex items-center">{post.film.title}</span>
        ) : (
          <select className="input" value={film} onChange={(event) => setFilm(event.target.value)}>
            <option value="">Choose a film</option>
            {[...films]
              .sort((a, b) => a.title.localeCompare(b.title))
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
          </select>
        )}
      </label>
      <label className="field">
        Title (optional)
        <input className="input" maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <label className="field">
        What stood out to you?
        <textarea className="input" rows={10} maxLength={30000} value={body} onChange={(event) => setBody(event.target.value)} />
      </label>
      <label className="check">
        <input type="checkbox" checked={spoiler} onChange={(event) => setSpoiler(event.target.checked)} />
        <span>This post gives away part of the story</span>
      </label>
      <FormError>{form.error}</FormError>
      <button className="btn lg main justify-self-start" disabled={form.busy}>
        {form.busy ? "Posting…" : post ? "Save changes" : "Post"}
      </button>
    </form>
  );
}

function EditPost({ id }: { id: string }) {
  const post = usePost(id);
  return <Loaded query={post}>{(data) => <PostForm post={data} />}</Loaded>;
}

function Write() {
  const params = useSearchParams();
  const editing = params.get("post");
  return (
    <>
      <PageHead title={editing ? "Edit your post" : "Write a post"} back={{ href: "/test/community", label: "Back to the community" }} />
      {editing ? <EditPost id={editing} /> : <PostForm filmId={params.get("film") ?? ""} />}
    </>
  );
}

export default function WritePage() {
  return (
    <div className="page read">
      <Suspense>
        <Write />
      </Suspense>
    </div>
  );
}
