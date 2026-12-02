"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function ReportFormInner() {
  const params = useSearchParams();
  const [reportedId, setReportedId] = useState(params.get("profile") ?? "");
  const [reason, setReason] = useState("fake_profile");
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportedId, reason, details }),
      });
      if (res.ok) {
        setStatus("Report submitted. Thank you for helping keep the community safe.");
        setDetails("");
      } else {
        const d = (await res.json()) as { error?: string };
        setStatus(d.error || "Could not submit report.");
      }
    } catch {
      setStatus("Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[#141815] p-6"
    >
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
          Profile ID
        </label>
        <input
          type="text"
          required
          value={reportedId}
          onChange={(e) => setReportedId(e.target.value)}
          placeholder="UUID from result or connection"
          className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
          Reason
        </label>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="min-h-[46px] w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
        >
          <option value="fake_profile">Fake or impersonated profile</option>
          <option value="harassment">Harassment</option>
          <option value="underage">Suspected underage user</option>
          <option value="spam">Spam or links</option>
          <option value="other">Other</option>
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
          Details (optional)
        </label>
        <textarea
          rows={4}
          maxLength={500}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#1c221d] p-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--border-focus)] focus:outline-none"
        />
      </div>

      {status && <p className="text-xs text-[#ddf279]">{status}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="flex min-h-[46px] w-full items-center justify-center rounded-full bg-[#f27d52] text-sm font-semibold text-[#0c0f0d] disabled:opacity-50"
      >
        {submitting ? "Submitting..." : "Submit report"}
      </button>
    </form>
  );
}

export default function ReportPage() {
  return (
    <div className="mx-auto w-full max-w-xl space-y-6 px-4 py-12 sm:px-6">
      <h1
        className="text-title font-bold text-[var(--text-primary)]"
        style={{ fontFamily: "var(--font-display)" }}
      >
        Report a profile
      </h1>
      <Suspense fallback={<p className="text-sm text-[var(--text-muted)]">Loading...</p>}>
        <ReportFormInner />
      </Suspense>
    </div>
  );
}
