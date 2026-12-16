import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { UploadedResumes } from "./UploadedResumes";

afterEach(() => vi.unstubAllGlobals());

it("lists uploads and removes a file after confirmation", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json([
      { id: "resume-1", originalFileName: "Sample.pdf", createdAt: "2026-12-01T00:00:00Z" },
    ]))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<UploadedResumes />);

  await user.click(screen.getByRole("button", { name: "Show uploaded resumes" }));
  await user.click(await screen.findByRole("button", { name: "Delete Sample.pdf" }));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Confirm deletion of Sample.pdf" }));

  expect(await screen.findByText("No uploaded resumes.")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/api\/v1\/resumes\/resume-1$/),
    expect.objectContaining({ method: "DELETE" }),
  );
});
