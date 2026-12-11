"use client";

import { BracesIcon, CopyIcon, TrashIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SplitPane } from "@/components/workspace/split-pane";

const BUTTON_VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "destructive",
  "link",
] as const;
const BUTTON_SIZES = ["xs", "sm", "default", "lg"] as const;
const ICON_SIZES = ["icon-xs", "icon-sm", "icon", "icon-lg"] as const;
const BADGE_VARIANTS = [
  "default",
  "secondary",
  "outline",
  "ghost",
  "link",
  "success",
  "warning",
  "info",
  "destructive",
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = title.toLowerCase().replaceAll(" ", "-");
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 border-t pt-6">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

/** Every UI kit component in every state. Hover and focus states: try them live. */
export function Showcase() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">UI kit</h1>
      <Buttons />
      <TextFields />
      <Selects />
      <Switches />
      <TabsExamples />
      <Badges />
      <Keys />
      <Tooltips />
      <Dialogs />
      <Menus />
      <Toasts />
      <SplitPanes />
    </>
  );
}

function Buttons() {
  return (
    <Section title="Button">
      <Row>
        {BUTTON_VARIANTS.map((variant) => (
          <Button key={variant} variant={variant}>
            {variant}
          </Button>
        ))}
      </Row>
      <Row>
        {BUTTON_VARIANTS.map((variant) => (
          <Button key={variant} variant={variant} disabled>
            {variant} disabled
          </Button>
        ))}
      </Row>
      <Row>
        {BUTTON_SIZES.map((size) => (
          <Button key={size} size={size}>
            <CopyIcon data-icon="inline-start" aria-hidden="true" />
            size {size}
          </Button>
        ))}
        {ICON_SIZES.map((size) => (
          <Button key={size} size={size} variant="outline" aria-label={`Copy (${size})`}>
            <CopyIcon aria-hidden="true" />
          </Button>
        ))}
      </Row>
    </Section>
  );
}

function TextFields() {
  return (
    <>
      <Section title="Input">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="input-empty" label="Empty">
            <Input id="input-empty" placeholder="Placeholder" />
          </Field>
          <Field id="input-filled" label="Filled">
            <Input id="input-filled" defaultValue="Some text" />
          </Field>
          <Field id="input-invalid" label="Invalid">
            <Input id="input-invalid" defaultValue="Not a URL" aria-invalid />
          </Field>
          <Field id="input-disabled" label="Disabled">
            <Input id="input-disabled" defaultValue="Read only" disabled />
          </Field>
          <Field id="input-file" label="File">
            <Input id="input-file" type="file" />
          </Field>
        </div>
      </Section>
      <Section title="Textarea">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="textarea-empty" label="Empty text">
            <Textarea id="textarea-empty" placeholder="Paste something…" />
          </Field>
          <Field id="textarea-filled" label="Filled text (monospace)">
            <Textarea
              id="textarea-filled"
              className="font-mono"
              defaultValue={'{\n  "ok": true\n}'}
            />
          </Field>
          <Field id="textarea-invalid" label="Invalid text">
            <Textarea id="textarea-invalid" defaultValue="{ oops" aria-invalid />
          </Field>
          <Field id="textarea-disabled" label="Disabled text">
            <Textarea id="textarea-disabled" defaultValue="Read only" disabled />
          </Field>
        </div>
      </Section>
    </>
  );
}

function SelectOptions() {
  return (
    <SelectContent>
      <SelectGroup>
        <SelectLabel>Spaces</SelectLabel>
        <SelectItem value="2">2 spaces</SelectItem>
        <SelectItem value="4">4 spaces</SelectItem>
      </SelectGroup>
      <SelectSeparator />
      <SelectGroup>
        <SelectLabel>Other</SelectLabel>
        <SelectItem value="tab">Tab</SelectItem>
        <SelectItem value="none" disabled>
          None (disabled)
        </SelectItem>
      </SelectGroup>
    </SelectContent>
  );
}

function Selects() {
  return (
    <Section title="Select">
      <Row>
        <Select>
          <SelectTrigger aria-label="Indentation">
            <SelectValue placeholder="Indentation" />
          </SelectTrigger>
          <SelectOptions />
        </Select>
        <Select defaultValue="2">
          <SelectTrigger size="sm" aria-label="Indentation, small">
            <SelectValue />
          </SelectTrigger>
          <SelectOptions />
        </Select>
        <Select defaultValue="2">
          <SelectTrigger aria-label="Indentation, invalid" aria-invalid>
            <SelectValue />
          </SelectTrigger>
          <SelectOptions />
        </Select>
        <Select defaultValue="2" disabled>
          <SelectTrigger aria-label="Indentation, disabled">
            <SelectValue />
          </SelectTrigger>
          <SelectOptions />
        </Select>
      </Row>
    </Section>
  );
}

const SWITCHES = [
  { id: "switch-off", label: "Off" },
  { id: "switch-on", label: "On", defaultChecked: true },
  { id: "switch-small", label: "Small", defaultChecked: true, size: "sm" },
  { id: "switch-disabled", label: "Disabled off", disabled: true },
  { id: "switch-disabled-on", label: "Disabled on", disabled: true, defaultChecked: true },
] as const;

function Switches() {
  return (
    <Section title="Switch">
      <Row>
        {SWITCHES.map(({ id, label, ...props }) => (
          <div key={id} className="flex items-center gap-2">
            <Switch id={id} {...props} />
            <Label htmlFor={id}>{label}</Label>
          </div>
        ))}
      </Row>
    </Section>
  );
}

function TabsExamples() {
  return (
    <Section title="Tabs">
      {(["default", "line"] as const).map((variant) => (
        <Tabs key={variant} defaultValue="input">
          <TabsList variant={variant} aria-label={`Tabs, ${variant}`}>
            <TabsTrigger value="input">Input</TabsTrigger>
            <TabsTrigger value="output">Output</TabsTrigger>
            <TabsTrigger value="disabled" disabled>
              Disabled
            </TabsTrigger>
          </TabsList>
          <TabsContent value="input">Input panel ({variant})</TabsContent>
          <TabsContent value="output">Output panel ({variant})</TabsContent>
        </Tabs>
      ))}
      <Tabs defaultValue="general" orientation="vertical">
        <TabsList aria-label="Tabs, vertical">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
        </TabsList>
        <TabsContent value="general">General panel</TabsContent>
        <TabsContent value="advanced">Advanced panel</TabsContent>
      </Tabs>
    </Section>
  );
}

function Badges() {
  return (
    <Section title="Badge">
      <Row>
        {BADGE_VARIANTS.map((variant) => (
          <Badge key={variant} variant={variant}>
            {variant}
          </Badge>
        ))}
        <Badge variant="secondary">
          <BracesIcon data-icon="inline-start" aria-hidden="true" />
          with icon
        </Badge>
      </Row>
    </Section>
  );
}

function Keys() {
  return (
    <Section title="Kbd">
      <Row>
        <Kbd>Esc</Kbd>
        <KbdGroup>
          <Kbd>Ctrl</Kbd>
          <Kbd>Enter</Kbd>
        </KbdGroup>
      </Row>
    </Section>
  );
}

function Tooltips() {
  return (
    <Section title="Tooltip">
      <Row>
        {(["top", "right", "bottom", "left"] as const).map((side) => (
          <Tooltip key={side}>
            <TooltipTrigger asChild>
              <Button variant="outline">Tooltip {side}</Button>
            </TooltipTrigger>
            <TooltipContent side={side}>
              Copy <Kbd>C</Kbd>
            </TooltipContent>
          </Tooltip>
        ))}
      </Row>
    </Section>
  );
}

function Dialogs() {
  return (
    <Section title="Dialog">
      <Row>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">Open dialog</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Clear local data?</DialogTitle>
              <DialogDescription>
                Removes settings and favorites saved in this browser.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="destructive">Clear</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Row>
    </Section>
  );
}

function Menus() {
  const [wrap, setWrap] = useState(true);
  const [indent, setIndent] = useState("2");

  return (
    <Section title="Dropdown menu">
      <Row>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">Open dropdown</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-52">
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuItem>
              <CopyIcon aria-hidden="true" />
              Copy
              <DropdownMenuShortcut>Ctrl+C</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem disabled>Disabled</DropdownMenuItem>
            <DropdownMenuItem variant="destructive">
              <TrashIcon aria-hidden="true" />
              Delete
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={wrap} onCheckedChange={setWrap}>
              Wrap lines
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup value={indent} onValueChange={setIndent}>
              <DropdownMenuRadioItem value="2">2 spaces</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="4">4 spaces</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>Download</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      </Row>
    </Section>
  );
}

function Toasts() {
  return (
    <Section title="Toast">
      <Row>
        <Button variant="outline" onClick={() => toast("Plain message")}>
          Plain toast
        </Button>
        {(["success", "info", "warning", "error", "loading"] as const).map((type) => (
          <Button
            key={type}
            variant="outline"
            onClick={() => toast[type](`Message: ${type}`, { duration: 4000 })}
          >
            {type} toast
          </Button>
        ))}
        <Button
          variant="outline"
          onClick={() =>
            toast("Input cleared", {
              description: "The editor is empty now.",
              action: { label: "Undo", onClick: () => undefined },
            })
          }
        >
          Toast with action
        </Button>
      </Row>
    </Section>
  );
}

function SplitPanes() {
  return (
    <Section title="Split pane">
      <SplitPane
        id="dev-horizontal"
        className="md:h-48"
        first={{ label: "Source", content: <DemoPane>First pane</DemoPane> }}
        second={{ label: "Result", content: <DemoPane>Second pane</DemoPane> }}
      />
      <SplitPane
        id="dev-vertical"
        orientation="vertical"
        className="md:h-72"
        first={{ label: "Top", content: <DemoPane>Top pane</DemoPane> }}
        second={{ label: "Bottom", content: <DemoPane>Bottom pane</DemoPane> }}
      />
    </Section>
  );
}

function DemoPane({ children }: { children: ReactNode }) {
  return <div className="h-full min-h-24 rounded-lg border bg-muted p-3">{children}</div>;
}
