import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Story } from "@/api/types";
import { json, mockFetch } from "@/test/fetchMock";
import { me, page } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

function backend(respond: (body: FormData) => Response) {
  const stories: Story[] = [];
  const sent: FormData[] = [];
  mockFetch((url, init) => {
    const method = init.method ?? "GET";
    if (url === "/backend/user/me/") return json(me);
    if (url.startsWith("/backend/post/?")) return json(page([]));
    if (url.startsWith("/backend/notification/")) return json({ unread_count: 0 });
    if (url === "/backend/story/" && method === "POST") {
      const body = init.body as FormData;
      sent.push(body);
      const response = respond(body);
      if (response.ok) {
        stories.push({
          id: stories.length + 1,
          author: me,
          author_id: me.id,
          text: String(body.get("text") ?? ""),
          image: null,
          created_at: new Date().toISOString(),
          view_count: 0,
          is_viewed: false,
        });
      }
      return response;
    }
    if (url === "/backend/story/") return json(stories);
    return json({ detail: "Not found." }, 404);
  });
  return sent;
}

async function openComposer() {
  signIn();
  renderApp("/");
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Add story" }));
  return { user, dialog: screen.getByRole("dialog", { name: "New story" }) };
}

describe("StoryComposerDialog", () => {
  beforeEach(() => {
    // jsdom has no object URLs; the composer only needs them for the preview.
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
  });

  it("shares a text story and shows it in the bar", async () => {
    const sent = backend(() => json({}, 201));
    const { user, dialog } = await openComposer();
    const share = within(dialog).getByRole("button", { name: "Share story" });
    expect(share).toBeDisabled();

    await user.type(within(dialog).getByLabelText("Story text"), "  Good morning ");
    await user.click(share);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Story shared for the next 24 hours",
    );
    expect(sent[0]?.get("text")).toBe("Good morning");
    expect(sent[0]?.has("image")).toBe(false);
    expect(screen.queryByRole("dialog", { name: "New story" })).not.toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: /Open stories by demo/ }),
    ).toBeInTheDocument();
  });

  it("allows an image-only story and lets you remove the image", async () => {
    const sent = backend(() => json({}, 201));
    const { user, dialog } = await openComposer();
    const share = within(dialog).getByRole("button", { name: "Share story" });
    const file = new File(["png"], "sunrise.png", { type: "image/png" });

    await user.upload(within(dialog).getByLabelText("Add image"), file);
    expect(within(dialog).getByRole("img", { name: "Selected" })).toHaveAttribute(
      "src",
      "blob:preview",
    );
    expect(share).toBeEnabled();

    await user.click(within(dialog).getByRole("button", { name: "Remove image" }));
    expect(
      within(dialog).queryByRole("img", { name: "Selected" }),
    ).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
    expect(share).toBeDisabled();

    await user.upload(within(dialog).getByLabelText("Add image"), file);
    await user.click(share);

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.get("image")).toBe(file);
  });

  it("keeps the dialog open and shows the server error", async () => {
    backend(() => json({ detail: "Stories are disabled." }, 400));
    const { user, dialog } = await openComposer();

    await user.type(within(dialog).getByLabelText("Story text"), "Hi");
    await user.click(within(dialog).getByRole("button", { name: "Share story" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Stories are disabled.",
    );
    expect(within(dialog).getByLabelText("Story text")).toHaveValue("Hi");
  });

  it("cancels without sending anything", async () => {
    const sent = backend(() => json({}, 201));
    const { user, dialog } = await openComposer();

    await user.type(within(dialog).getByLabelText("Story text"), "Never mind");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog", { name: "New story" })).not.toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });
});
