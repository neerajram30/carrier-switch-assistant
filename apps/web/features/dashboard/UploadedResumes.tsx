"use client";

import { useRef, useState } from "react";
import { getAuthHeaders } from "@/lib/auth-headers";

interface UploadedResume {
  id: string;
  originalFileName: string;
  createdAt: string;
}

export function UploadedResumes() {
  const [resumes, setResumes] = useState<UploadedResume[] | null>(null);
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const api = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001"}/api/v1/resumes`;

  async function loadResumes() {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(api, { headers: getAuthHeaders(), cache: "no-store" });
      if (!response.ok) throw new Error();
      setResumes(await response.json());
    } catch {
      setMessage("Could not load your uploads. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function deleteResume(id: string) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(`${api}/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      if (response.status === 409) {
        setMessage("Try again after processing finishes and 65 minutes have passed since the upload started.");
        return;
      }
      if (!response.ok) throw new Error();
      setResumes((current) => current?.filter((resume) => resume.id !== id) ?? []);
      setSelected(null);
      setMessage("Resume deleted. Your career profile and roadmaps are still available.");
      headingRef.current?.focus();
    } catch {
      setMessage("Could not delete your resume. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="uploaded-resumes-heading" className="mt-6 rounded-xl border border-current/20 p-4">
      <h2 id="uploaded-resumes-heading" ref={headingRef} tabIndex={-1} className="text-base font-medium">Uploaded resumes</h2>
      <p className="mt-1 text-sm">Deleting an upload removes the file and its extraction record. Your saved profile and roadmaps stay available.</p>
      {resumes === null ? (
        <button type="button" className="mt-3 rounded border px-3 py-2 text-sm" disabled={pending} onClick={loadResumes}>
          {pending ? "Loading uploads…" : "Show uploaded resumes"}
        </button>
      ) : resumes.length === 0 ? (
        <p className="mt-3 text-sm">No uploaded resumes.</p>
      ) : (
        <ul className="mt-3 divide-y divide-current/20">
          {resumes.map(({ id, originalFileName, createdAt }) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <div className="min-w-0 break-all">
                <p>{originalFileName}</p>
                <time dateTime={createdAt}>{new Date(createdAt).toLocaleDateString()}</time>
              </div>
              {selected === id ? (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="rounded border px-3 py-2" disabled={pending} onClick={() => deleteResume(id)} aria-label={`Confirm deletion of ${originalFileName}`}>
                    {pending ? "Deleting…" : "Confirm deletion"}
                  </button>
                  <button type="button" className="rounded border px-3 py-2" disabled={pending} onClick={() => setSelected(null)}>Cancel</button>
                </div>
              ) : (
                <button type="button" className="rounded border px-3 py-2" disabled={pending} onClick={() => setSelected(id)} aria-label={`Delete ${originalFileName}`}>Delete</button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="mt-2 text-sm">{message}</p>
    </section>
  );
}
