"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { api, errorText } from "@/lib/viewer/api";
import { keys, useFriendRequests, useFriends } from "@/lib/viewer/queries";
import type { FriendSearchResult } from "@/lib/viewer/types";

import { Avatar, Loaded } from "../ui";

const STATUS: Record<FriendSearchResult["relationship_status"], string> = {
  none: "",
  friends: "Friends",
  outgoing_pending: "Request sent",
  incoming_pending: "Sent you a request",
};

function Search({ act, busy }: { act: (path: string, body: object, done: string) => void; busy: boolean }) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(text.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [text]);
  const results = useQuery({
    queryKey: [...keys.friends, "search", query],
    enabled: query.length >= 2,
    queryFn: () => api<{ results: FriendSearchResult[] }>(`wallet/friends/search?q=${encodeURIComponent(query)}&limit=15`),
  });
  return (
    <section>
      <label className="field">
        Find people
        <input className="input" type="search" placeholder="Name, username or full email" value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      {query.length >= 2 && (
        <Loaded query={results}>
          {({ results: people }) =>
            people.length ? (
              people.map((person) => (
                <div key={person.user_id} className="row">
                  <Avatar name={person.display_name} />
                  <span className="grow">
                    <b className="break block">{person.display_name}</b>
                    {person.user_name && <span className="mut small">@{person.user_name}</span>}
                  </span>
                  {person.can_send_request && person.wallet_id ? (
                    <button
                      type="button"
                      className="btn sm"
                      disabled={busy}
                      onClick={() => act("wallet/friends/request", { recipient: person.wallet_id }, "Friend request sent")}
                    >
                      Add friend
                    </button>
                  ) : (
                    <span className="mut text-sm">{STATUS[person.relationship_status]}</span>
                  )}
                </div>
              ))
            ) : (
              <p className="mut mt-3">Nobody matches “{query}”.</p>
            )
          }
        </Loaded>
      )}
    </section>
  );
}

export default function Friends() {
  const client = useQueryClient();
  const friends = useFriends();
  const requests = useFriendRequests();
  const [busy, setBusy] = useState(false);

  const act = async (path: string, body: object, done: string) => {
    setBusy(true);
    try {
      await api(path, { method: "POST", body });
      toast.success(done);
      // Accepting can release tokens that were waiting for the friendship.
      await Promise.all([
        client.invalidateQueries({ queryKey: keys.friends }),
        client.invalidateQueries({ queryKey: keys.wallet }),
      ]);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };
  const incoming = (requests.data?.incoming ?? []).filter((request) => request.status === "pending");
  const outgoing = (requests.data?.outgoing ?? []).filter((request) => request.status === "pending");

  return (
    <div className="grid gap-7">
      <Search act={(...input) => void act(...input)} busy={busy} />
      {incoming.length > 0 && (
        <section>
          <h3 className="h3">Requests</h3>
          {incoming.map((request) => {
            const name = request.from_user_full_name || request.from_user_name || "Zuimi viewer";
            const path = `wallet/friends/requests/${request.id}/respond`;
            return (
              <div key={request.id} className="row flex-wrap">
                <Avatar name={name} />
                <b className="break grow basis-24">{name}</b>
                <button type="button" className="btn sm main" disabled={busy} onClick={() => void act(path, { action: "accept" }, `You and ${name} are friends`)}>
                  Accept
                </button>
                <button type="button" className="btn sm" disabled={busy} onClick={() => void act(path, { action: "reject" }, "Request declined")}>
                  Decline
                </button>
              </div>
            );
          })}
        </section>
      )}
      {outgoing.length > 0 && (
        <section>
          <h3 className="h3">Waiting for an answer</h3>
          {outgoing.map((request) => {
            const name = request.to_user_full_name || request.to_user_name || "Zuimi viewer";
            return (
              <div key={request.id} className="row">
                <Avatar name={name} />
                <b className="break grow">{name}</b>
                <span className="mut text-sm">Request sent</span>
              </div>
            );
          })}
        </section>
      )}
      <section>
        <h3 className="h3">Your friends</h3>
        <Loaded query={friends}>
          {(items) =>
            items.length ? (
              items.map((friend) => {
                const name = friend.friend_full_name || friend.friend_user_name || "Zuimi viewer";
                return (
                  <Link key={friend.id} className="row" href={`/test/community/people/${friend.friend}`}>
                    <Avatar name={name} src={friend.friend_profile_picture} />
                    <span className="grow">
                      <b className="break block">{name}</b>
                      {friend.friend_user_name && <span className="mut small">@{friend.friend_user_name}</span>}
                    </span>
                  </Link>
                );
              })
            ) : (
              <p className="mut mt-1">Friends can send each other tokens straight away. Search above to add someone.</p>
            )
          }
        </Loaded>
      </section>
    </div>
  );
}
