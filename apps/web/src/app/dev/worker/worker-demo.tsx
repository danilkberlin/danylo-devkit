"use client";

import { useState } from "react";

import { StatusPanel } from "@/components/tool/status-panel";
import { Button } from "@/components/ui/button";
import { useTaskRunner } from "@/hooks/use-task-runner";
import type { Run } from "@/lib/timed";

import type { DemoTasks } from "./worker";

export function WorkerDemo() {
  const { run, cancel, progress } = useTaskRunner<DemoTasks>(
    () => new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
  const [last, setLast] = useState<Run<unknown> | null>(null);
  const [clicks, setClicks] = useState(0);

  const start = async (milliseconds: number, timeoutMs?: number) => {
    setLast(await run("block", milliseconds, { timeoutMs }));
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void start(500)}>Run for 0.5 s</Button>
        <Button onClick={() => void start(60_000)}>Run for 60 s</Button>
        <Button onClick={() => void start(60_000, 500)}>Run with a 0.5 s timeout</Button>
        <Button variant="outline" onClick={cancel} disabled={progress === null}>
          Cancel
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setClicks(clicks + 1);
          }}
        >
          Clicks: {clicks}
        </Button>
      </div>
      <progress aria-label="Progress" value={progress ?? 0} />
      <div role="status">
        <StatusPanel run={last} idle="Not run yet." />
      </div>
    </>
  );
}
