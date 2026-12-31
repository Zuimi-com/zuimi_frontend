"use client";

import { useState } from "react";

export default function ForensicsLaunch({ basePath = "/api/operator/backend" }: { basePath?: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function openConsole() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`${basePath}/operators/forensics-ticket`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) { setError(data.detail ?? "Forensics is unavailable."); return; }
      const form = document.createElement("form");
      form.method = "POST"; form.action = data.url;
      const input = document.createElement("input"); input.type = "hidden"; input.name = "ticket"; input.value = data.ticket;
      form.append(input); document.body.append(form); form.submit();
    } catch { setError("Could not open the forensics console."); }
    finally { setBusy(false); }
  }
  const inAdmin = basePath === "/api/admin/backend";
  const Container = inAdmin ? "section" : "main";
  return <Container className={inAdmin ? "max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6" : "mx-auto max-w-3xl space-y-5 px-2 py-4 sm:p-8"}><h1 className="text-2xl font-bold">Forensics investigations</h1>
    <p>Open the restricted evidence and attribution console with your Zuimi operator account.</p>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button disabled={busy} onClick={openConsole} className={inAdmin ? "aw-btn primary" : "rounded bg-blue-600 px-5 py-3 text-white disabled:opacity-50"}>{busy ? "Opening…" : "Open forensics console"}</button>
  </Container>;
}
