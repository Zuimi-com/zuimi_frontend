"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import ContentMenu from "@/components/viewer/community/ContentMenu";
import { AuthorName, PostCard } from "@/components/viewer/community/parts";
import { Avatar, Dialog, FormError, Loaded, More } from "@/components/viewer/ui";
import { useForm } from "@/components/viewer/useForm";
import { api, errorText } from "@/lib/viewer/api";
import { useCommunityActions, useCommunityProfile, usePages, usePostsBy } from "@/lib/viewer/community";
import { keys, useWallet } from "@/lib/viewer/queries";
import type { Author, CommunityProfile } from "@/lib/viewer/types";

function BioDialog({ bio, onClose }: { bio: string; onClose: () => void }) {
  const client = useQueryClient();
  const [text, setText] = useState(bio);
  const form = useForm(async () => {
    await api("community/profiles/me", { method: "PATCH", body: { bio: text.trim() } });
    await client.invalidateQueries({ queryKey: keys.community });
    onClose();
  });
  return (
    <Dialog title="Edit your bio" onClose={onClose}>
      <form className="stack" onSubmit={form.submit}>
        <label className="field">
          About you
          <textarea className="input" rows={4} maxLength={500} value={text} onChange={(event) => setText(event.target.value)} />
        </label>
        <FormError>{form.error}</FormError>
        <button className="btn main" disabled={form.busy}>
          {form.busy ? "Saving…" : "Save"}
        </button>
      </form>
    </Dialog>
  );
}

function PeopleDialog({ id, list, onClose }: { id: string; list: "followers" | "following"; onClose: () => void }) {
  const people = usePages<Author>(["people", id, list], `community/profiles/${id}/${list}`);
  return (
    <Dialog title={list === "followers" ? "Followers" : "Following"} onClose={onClose}>
      <Loaded query={people}>
        {() =>
          people.items.length ? (
            people.items.map((person) => (
              <Link key={person.id} className="row" href={`/test/community/people/${person.id}`} onClick={onClose}>
                <Avatar name={person.display_name} src={person.avatar} />
                <span className="grow">
                  <AuthorName author={person} />
                </span>
              </Link>
            ))
          ) : (
            <p className="mut">Nobody yet.</p>
          )
        }
      </Loaded>
      <More query={people} />
    </Dialog>
  );
}

function Person({ person }: { person: CommunityProfile }) {
  const router = useRouter();
  const myId = useWallet().data?.user;
  const { follow } = useCommunityActions();
  const posts = usePostsBy("author", person.id);
  const [dialog, setDialog] = useState<"bio" | "followers" | "following" | null>(null);
  const mine = myId === person.id;
  const count = (list: "followers" | "following", value: number) => (
    <button type="button" className="mut min-h-11 hover:underline" onClick={() => setDialog(list)}>
      <b className="num text-[var(--fg)]">{value}</b> {list === "followers" && value === 1 ? "follower" : list}
    </button>
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={person.display_name} src={person.avatar} size={76} />
        <h1 className="h1 grow basis-44">
          <AuthorName author={person} />
        </h1>
        {mine ? (
          <button type="button" className="btn sm" onClick={() => setDialog("bio")}>
            Edit bio
          </button>
        ) : (
          myId && (
            <div className="flex gap-2">
              <button
                type="button"
                className={`btn sm ${person.following ? "" : "main"}`}
                disabled={follow.isPending}
                onClick={() =>
                  follow.mutate({ id: person.id, on: !person.following }, { onError: (error) => toast.error(errorText(error)) })
                }
              >
                {person.following ? "Unfollow" : "Follow"}
              </button>
              <ContentMenu author={person} onRemoved={() => router.replace("/test/community")} />
            </div>
          )
        )}
      </div>
      {person.bio && <p className="break mt-4 whitespace-pre-line text-base">{person.bio}</p>}
      <div className="mt-2 flex gap-6">
        {count("followers", person.follower_count)}
        {count("following", person.following_count)}
      </div>
      <h2 className="h2 mb-3.5 mt-7">Posts</h2>
      <Loaded query={posts}>
        {() => (
          <div className="grid gap-4">
            {posts.items.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
            {!posts.items.length && <p className="mut">No posts yet.</p>}
          </div>
        )}
      </Loaded>
      <More query={posts} />
      {dialog === "bio" && <BioDialog bio={person.bio} onClose={() => setDialog(null)} />}
      {(dialog === "followers" || dialog === "following") && (
        <PeopleDialog id={person.id} list={dialog} onClose={() => setDialog(null)} />
      )}
    </>
  );
}

export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const person = useCommunityProfile(id);
  return (
    <div className="page read">
      <Loaded query={person}>{(data) => <Person key={data.id} person={data} />}</Loaded>
    </div>
  );
}
