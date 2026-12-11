"use client";

import { useRef, useState } from "react";

import { Editor, EDITOR_LANGUAGES, type EditorHandle, type EditorLanguage } from "@devkit/editor";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const SAMPLES: Record<EditorLanguage, string> = {
  plain: "Just text.",
  json: '{\n  "name": "DevKit",\n  "tools": 22,\n  "free": true,\n  "oops": 1,\n}\n',
  sql: "SELECT id, name FROM users WHERE active = true -- comment\nORDER BY name;\n",
  javascript: "const sum = (a, b) => a + b; // comment\nconsole.info(sum(1, 2));\n",
  typescript: "interface User {\n  name: string;\n  age?: number;\n}\n",
  php: '<?php\nfunction hello(string $name): string {\n    return "Hello $name";\n}\n',
  python: 'def hello(name: str) -> str:\n    """Greets."""\n    return f"Hello {name}"\n',
  go: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello")\n}\n',
  java: 'record User(String name, int age) {\n  static final String KIND = "user";\n}\n',
  yaml: "services:\n  web:\n    image: nginx # comment\n    ports: [80, 443]\n",
  dotenv: "# comment\nAPP_ENV=production\nAPP_DEBUG=false\n",
};

/** A JSON document of at least `megabytes` MB, one item per line. */
function largeJson(megabytes: number): string {
  const line = '  { "id": 1234567890, "name": "Item name", "active": true, "tags": ["a", "b"] }';
  const count = Math.ceil((megabytes * 1024 * 1024) / (line.length + 2));
  return `[\n${Array.from({ length: count }, () => line).join(",\n")}\n]\n`;
}

export function EditorDemo() {
  const editor = useRef<EditorHandle>(null);
  const [language, setLanguage] = useState<EditorLanguage>("json");
  const [value, setValue] = useState(SAMPLES.json);
  const [readOnly, setReadOnly] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={language}
          onValueChange={(next: EditorLanguage) => {
            setLanguage(next);
            setValue(SAMPLES[next]);
          }}
        >
          <SelectTrigger aria-label="Language">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EDITOR_LANGUAGES.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          onClick={() => {
            const comma = value.lastIndexOf(",");
            editor.current?.setDiagnostics([
              { from: comma, to: comma + 1, severity: "error", message: "Trailing comma" },
            ]);
          }}
        >
          Mark last comma
        </Button>
        <Button variant="outline" onClick={() => editor.current?.goTo({ line: 3, column: 12 })}>
          Go to line 3
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setValue(largeJson(5));
          }}
        >
          Load 5 MB
        </Button>
        <div className="flex items-center gap-2">
          <Switch id="read-only" checked={readOnly} onCheckedChange={setReadOnly} />
          <Label htmlFor="read-only">Read-only</Label>
        </div>
      </div>
      <Editor
        ref={editor}
        aria-label="Demo editor"
        language={language}
        value={value}
        onChange={setValue}
        readOnly={readOnly}
        className="h-96 overflow-hidden rounded-lg border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
      />
      <p className="text-sm text-muted-foreground">
        Length: <output>{value.length}</output>
      </p>
    </>
  );
}
