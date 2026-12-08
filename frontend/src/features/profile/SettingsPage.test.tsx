import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { json, mockFetch } from "@/test/fetchMock";
import { me } from "@/test/fixtures";
import { renderApp, signIn } from "@/test/renderApp";

type Patch = (body: BodyInit | null | undefined) => Response;

function backend(patch: Patch = () => json(me)) {
  const bodies: (BodyInit | null | undefined)[] = [];
  mockFetch((url, init) => {
    if (url === "/backend/user/me/") return json(me);
    if (url.startsWith("/backend/notification/")) return json({ unread_count: 0 });
    if (url === `/backend/user/${me.id}/` && init.method === "PATCH") {
      bodies.push(init.body);
      return patch(init.body);
    }
    return json({ detail: "Not found." }, 404);
  });
  return bodies;
}

async function openSettings() {
  signIn();
  renderApp("/settings");
  await screen.findByRole("heading", { name: "Settings" });
  return userEvent.setup();
}

describe("SettingsPage", () => {
  it("saves the profile only after something changes", async () => {
    const bodies = backend((body) => json({ ...me, ...JSON.parse(String(body)) }));
    const user = await openSettings();
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();

    await user.type(screen.getByLabelText("Bio"), "Hello there");
    await user.click(save);

    expect(await screen.findByText("Profile saved")).toBeInTheDocument();
    expect(JSON.parse(String(bodies[0]))).toEqual({
      first_name: "Demo",
      last_name: "User",
      bio: "Hello there",
      birth_date: null,
    });
    await waitFor(() => expect(save).toBeDisabled());
  });

  it("shows server errors next to the profile field", async () => {
    backend(() => json({ bio: ["Bio contains a banned word."] }, 400));
    const user = await openSettings();

    await user.type(screen.getByLabelText("Bio"), "spam");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Bio contains a banned word.")).toBeInTheDocument();
  });

  it("does not send mismatched passwords", async () => {
    const bodies = backend();
    const user = await openSettings();

    await user.type(screen.getByLabelText("New password"), "longenough");
    await user.type(screen.getByLabelText("Confirm new password"), "different1");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByText("Passwords don't match")).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it("changes the password and clears the form", async () => {
    const bodies = backend();
    const user = await openSettings();

    await user.type(screen.getByLabelText("New password"), "longenough");
    await user.type(screen.getByLabelText("Confirm new password"), "longenough");
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(await screen.findByText("Password changed")).toBeInTheDocument();
    expect(JSON.parse(String(bodies[0]))).toEqual({ password: "longenough" });
    expect(screen.getByLabelText("New password")).toHaveValue("");
  });

  it("uploads a new avatar as form data", async () => {
    // jsdom has no object URLs; the page only needs them for the preview.
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
    const bodies = backend();
    const user = await openSettings();
    const file = new File(["png"], "me.png", { type: "image/png" });

    await user.upload(screen.getByLabelText(/Upload a new profile photo/), file);

    expect(await screen.findByText("Photo updated")).toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview");
    const body = bodies[0];
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get("avatar")).toBe(file);
  });
});
