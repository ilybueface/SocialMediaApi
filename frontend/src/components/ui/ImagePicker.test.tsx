import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ImagePicker } from "./ImagePicker";

function Harness({ onChange }: { onChange: (file: File | null) => void }) {
  const [file, setFile] = useState<File | null>(null);
  return (
    <>
      <ImagePicker
        file={file}
        onChange={(next) => {
          onChange(next);
          setFile(next);
        }}
        label="Attach photo"
      />
      <button type="button" onClick={() => setFile(null)}>
        Reset
      </button>
    </>
  );
}

const png = (name: string) => new File(["png"], name, { type: "image/png" });

describe("ImagePicker", () => {
  beforeEach(() => {
    let next = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++next}`);
    URL.revokeObjectURL = vi.fn();
  });

  it("accepts only images through a labelled input", () => {
    render(<Harness onChange={vi.fn()} />);
    expect(screen.getByLabelText("Attach photo")).toHaveAttribute("accept", "image/*");
  });

  it("previews the chosen file and frees the previous preview", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const input = screen.getByLabelText("Attach photo");

    await userEvent.upload(input, png("one.png"));
    expect(screen.getByRole("img", { name: "Selected" })).toHaveAttribute(
      "src",
      "blob:1",
    );

    await userEvent.upload(input, png("two.png"));
    expect(screen.getByRole("img", { name: "Selected" })).toHaveAttribute(
      "src",
      "blob:2",
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("removes the image", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await userEvent.upload(screen.getByLabelText("Attach photo"), png("one.png"));
    await userEvent.click(screen.getByRole("button", { name: "Remove image" }));

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
  });

  it("drops the preview when the parent clears the file", async () => {
    render(<Harness onChange={vi.fn()} />);

    await userEvent.upload(screen.getByLabelText("Attach photo"), png("one.png"));
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("frees the preview on unmount", async () => {
    const { unmount } = render(<Harness onChange={vi.fn()} />);
    await userEvent.upload(screen.getByLabelText("Attach photo"), png("one.png"));

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:1");
  });
});
