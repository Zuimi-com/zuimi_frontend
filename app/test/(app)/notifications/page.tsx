"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Loaded, More } from "@/components/viewer/ui";
import { api, errorText } from "@/lib/viewer/api";
import { usePages } from "@/lib/viewer/community";
import { timeAgo } from "@/lib/viewer/format";
import { keys, useCommunityUnread, useNotifications } from "@/lib/viewer/queries";
import type { AppNotification, CommunityNotification } from "@/lib/viewer/types";

const COMMUNITY_TEXT: Record<CommunityNotification["kind"], string> = {
  reply: "replied to you",
  industry_reply: "replied to you",
  follow: "started following you",
  post_reaction: "liked your post",
  followed_post: "wrote a new post",
  tracked_notable: "wrote about a film you track",
};

function linkFor({ details }: AppNotification) {
  if (details.case) return `/test/help/${String(details.case)}`;
  if (details.auth_flow) return "/test/settings/security";
  if (details.movie_id) return `/test/films/${String(details.movie_id)}`;
  if (details.friend_request_id) return "/test/settings/friends";
  return "/test/wallet";
}

function communityLink(item: CommunityNotification) {
  if (item.post) return `/test/community/posts/${item.post}`;
  if (item.film) return `/test/films/${item.film}`;
  return `/test/community/people/${item.actor.id}`;
}

function Item({ href, title, body, when, read, onOpen }: { href: string; title: string; body?: string; when: string; read: boolean; onOpen: () => void }) {
  return (
    <Link className="row" href={href} onClick={() => !read && onOpen()}>
      <span
        className="h-2 w-2 flex-none rounded-full"
        role={read ? undefined : "img"}
        aria-label={read ? undefined : "Unread"}
        style={{ background: read ? "transparent" : "#f12f7a" }}
      />
      <span className="grow">
        <span className={`break block ${read ? "" : "font-semibold"}`}>{title}</span>
        {body && <span className="mut break block text-sm">{body}</span>}
      </span>
      <span className="mut small whitespace-nowrap">{timeAgo(when)}</span>
    </Link>
  );
}

export default function NotificationsPage() {
  const client = useQueryClient();
  const account = useNotifications();
  const community = usePages<CommunityNotification>(["notifications"], "community/notifications");
  const unread = { account: account.data?.unread_count ?? 0, community: useCommunityUnread().data?.count ?? 0 };
  const [tab, setTab] = useState<"account" | "community">("account");

  const root = tab === "account" ? "notifications" : "community/notifications";
  const mark = (action: string) =>
    api(`${root}/${action}`, { method: "POST", body: {} })
      .then(() => client.invalidateQueries({ queryKey: tab === "account" ? keys.notifications : keys.community }))
      .catch((error) => toast.error(errorText(error)));

  return (
    <div className="page narrow">
      <div className="flex min-h-11 items-center gap-3">
        <h1 className="h1 grow">Notifications</h1>
        {unread[tab] > 0 && (
          <button type="button" className="link" onClick={() => void mark("read-all")}>
            Mark all read
          </button>
        )}
      </div>
      <div className="chips my-4" role="group" aria-label="Kind of notification">
        {(["account", "community"] as const).map((key) => (
          <button key={key} type="button" className="chip num" aria-pressed={tab === key} onClick={() => setTab(key)}>
            {key === "account" ? "Films and wallet" : "Community"}
            {unread[key] > 0 && ` (${unread[key]})`}
          </button>
        ))}
      </div>
      {tab === "account" ? (
        <Loaded query={account}>
          {({ results }) =>
            results.length ? (
              results.map((item) => (
                <Item
                  key={item.id}
                  href={linkFor(item)}
                  title={item.title}
                  body={item.message}
                  when={item.created_at}
                  read={item.is_read}
                  onOpen={() => void mark(`${item.id}/read`)}
                />
              ))
            ) : (
              <p className="mut">Nothing here yet.</p>
            )
          }
        </Loaded>
      ) : (
        <Loaded query={community}>
          {() => (
            <>
              {community.items.map((item) => (
                <Item
                  key={item.id}
                  href={communityLink(item)}
                  title={`${item.actor.display_name} ${COMMUNITY_TEXT[item.kind] ?? "was active in the community"}`}
                  when={item.created_at}
                  read={Boolean(item.read_at)}
                  onOpen={() => void mark(`${item.id}/read`)}
                />
              ))}
              {!community.items.length && <p className="mut">Nothing here yet.</p>}
              <More query={community} />
            </>
          )}
        </Loaded>
      )}
    </div>
  );
}
