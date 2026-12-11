import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { render } from "@/test/render";

describe("text fields", () => {
  it("are named by their label and accept typing", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Label htmlFor="name">Name</Label>
        <Input id="name" />
        <Label htmlFor="body">Body</Label>
        <Textarea id="body" />
      </>,
    );

    await user.type(screen.getByRole("textbox", { name: "Name" }), "dev");
    await user.type(screen.getByRole("textbox", { name: "Body" }), "kit");

    expect(screen.getByLabelText("Name")).toHaveValue("dev");
    expect(screen.getByLabelText("Body")).toHaveValue("kit");
  });
});

describe("Switch", () => {
  it("toggles with the space key", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Wrap lines" onCheckedChange={onCheckedChange} />);

    await user.tab();
    await user.keyboard(" ");

    expect(screen.getByRole("switch", { name: "Wrap lines" })).toBeChecked();
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(true);
  });
});

describe("Select", () => {
  it("opens, moves and selects with the keyboard", async () => {
    const user = userEvent.setup();
    render(
      <Select defaultValue="2">
        <SelectTrigger aria-label="Indentation">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="2">2 spaces</SelectItem>
          <SelectItem value="4">4 spaces</SelectItem>
        </SelectContent>
      </Select>,
    );

    await user.tab();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("option", { name: "2 spaces" })).toHaveFocus();
    await user.keyboard("{ArrowDown}{Enter}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Indentation" })).toHaveTextContent("4 spaces");
  });
});
