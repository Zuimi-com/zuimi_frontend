"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { api, errorText } from "@/lib/viewer/api";
import { REPORT_REASONS, useCommunityActions, usePages } from "@/lib/viewer/community";
import { timeAgo } from "@/lib/viewer/format";
import { keys } from "@/lib/viewer/queries";
import type { Author, Report, VerificationRequest } from "@/lib/viewer/types";

import { Avatar, FormError, Loaded, More } from "../ui";
import { FormProblem, useForm } from "../useForm";

export function Reports() {
  const reports = usePages<Report>(["reports"], "community/reports");
  return (
    <Loaded query={reports}>
      {() => (
        <>
          {!reports.items.length && <p className="mut">You haven’t reported anything.</p>}
          {reports.items.map((report) => (
            <div key={report.id} className="row">
              <span className="grow">
                <b className="block">{REPORT_REASONS[report.reason] ?? "Report"}</b>
                <span className="mut text-sm">
                  A {report.target_type} · {timeAgo(report.created_at)}
                </span>
              </span>
              <span className="text-right text-sm font-semibold" style={report.outcome === "action_taken" ? { color: "var(--good)" } : undefined}>
                {!report.resolved ? "Under review" : report.outcome === "action_taken" ? "Action taken" : "No rule broken"}
              </span>
            </div>
          ))}
          <More query={reports} />
        </>
      )}
    </Loaded>
  );
}

export function Blocked() {
  const people = usePages<Author>(["blocks"], "community/profiles/blocks");
  const { block } = useCommunityActions();
  return (
    <Loaded query={people}>
      {() => (
        <>
          {!people.items.length && (
            <p className="mut">You haven’t blocked anyone. People you block can’t interact with you, and you won’t see their posts.</p>
          )}
          {people.items.map((person) => (
            <div key={person.id} className="row">
              <Avatar name={person.display_name} src={person.avatar} />
              <b className="break grow">{person.display_name}</b>
              <button
                type="button"
                className="btn sm"
                disabled={block.isPending}
                onClick={() =>
                  block.mutate(
                    { id: person.id, on: false },
                    {
                      onSuccess: () => toast.success(`${person.display_name} is unblocked`),
                      onError: (error) => toast.error(errorText(error)),
                    },
                  )
                }
              >
                Unblock
              </button>
            </div>
          ))}
          <More query={people} />
        </>
      )}
    </Loaded>
  );
}

const EMPTY = { role: "", professional_name: "", evidence_url: "", additional_evidence_url: "", credits: "", message: "" };

function VerificationForm() {
  const client = useQueryClient();
  const [values, setValues] = useState(EMPTY);
  const bind = (name: keyof typeof EMPTY) => ({
    className: "input",
    value: values[name],
    onChange: (event: { target: { value: string } }) => setValues({ ...values, [name]: event.target.value }),
  });
  const form = useForm(async () => {
    if (!values.role) throw new FormProblem("Choose your role.");
    if (!values.professional_name.trim()) throw new FormProblem("Enter the name you work under.");
    if (!/^https?:\/\/\S+\.\S+/.test(values.evidence_url.trim())) {
      throw new FormProblem("Add a full link that shows your work, starting with https://");
    }
    if (!values.credits.trim()) throw new FormProblem("List at least one of your credits.");
    await api("community/verification-requests", { method: "POST", body: values });
    await client.invalidateQueries({ queryKey: keys.community });
  });
  return (
    <form className="stack" onSubmit={form.submit}>
      <p className="mut">Actors, directors and producers can get a badge beside their name in the community.</p>
      <label className="field">
        Role
        <select {...bind("role")}>
          <option value="">Choose a role</option>
          <option value="actor">Actor</option>
          <option value="director">Director</option>
          <option value="producer">Producer</option>
        </select>
      </label>
      <label className="field">
        Professional name
        <input maxLength={150} {...bind("professional_name")} />
      </label>
      <label className="field">
        Link that shows your work
        <input type="url" inputMode="url" maxLength={500} placeholder="https://" {...bind("evidence_url")} />
      </label>
      <label className="field">
        Another link (optional)
        <input type="url" inputMode="url" maxLength={500} placeholder="https://" {...bind("additional_evidence_url")} />
      </label>
      <label className="field">
        Your credits
        <textarea rows={4} maxLength={3000} placeholder="Film, role, year" {...bind("credits")} />
      </label>
      <label className="field">
        Anything else we should know (optional)
        <textarea rows={3} maxLength={2000} {...bind("message")} />
      </label>
      <FormError>{form.error}</FormError>
      <button className="btn main justify-self-start" disabled={form.busy}>
        {form.busy ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}

export function Verification() {
  const requests = usePages<VerificationRequest>(["verification"], "community/verification-requests");
  return (
    <Loaded query={requests}>
      {() => {
        const pending = requests.items.find((item) => item.status === "pending");
        const approved = requests.items.find((item) => item.status === "approved");
        const rejected = requests.items.find((item) => item.status === "rejected");
        if (pending) {
          return (
            <p className="note">
              <b className="block">Your request is under review.</b>
              Zuimi is checking your evidence. You can’t send another request while this one is open.
            </p>
          );
        }
        if (approved) return <p className="note">You’re verified. Your badge shows beside your name in the community.</p>;
        return (
          <>
            {rejected && (
              <p className="note mb-5">
                <b className="block">Your last request wasn’t approved.</b>
                {rejected.decision_reason} You can send a new one below.
              </p>
            )}
            <VerificationForm />
          </>
        );
      }}
    </Loaded>
  );
}
