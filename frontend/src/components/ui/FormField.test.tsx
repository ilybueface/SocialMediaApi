import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FormAlert } from "./FormAlert";
import { FormField } from "./FormField";
import { Input, Textarea } from "./Input";

describe("FormField", () => {
  it("labels its control", () => {
    render(
      <FormField label="Username">
        <Input />
      </FormField>,
    );

    const input = screen.getByLabelText("Username");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
  });

  it("describes the control with a hint", () => {
    render(
      <FormField label="Bio" hint="Up to 300 characters">
        <Textarea />
      </FormField>,
    );

    expect(screen.getByLabelText("Bio")).toHaveAccessibleDescription(
      "Up to 300 characters",
    );
  });

  it("marks the control invalid and shows the error instead of the hint", () => {
    render(
      <FormField label="Password" hint="At least 8 characters" error="Too short">
        <Input type="password" />
      </FormField>,
    );
    const input = screen.getByLabelText("Password");

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Too short");
    expect(screen.queryByText("At least 8 characters")).not.toBeInTheDocument();
  });
});

describe("FormAlert", () => {
  it("announces a message and renders nothing without one", () => {
    const { rerender, container } = render(<FormAlert />);
    expect(container).toBeEmptyDOMElement();

    rerender(<FormAlert message="Wrong password" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Wrong password");
  });
});
