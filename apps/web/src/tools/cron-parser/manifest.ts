import { defineTool } from "@/registry/manifest";

export const cronParser = defineTool({
  id: "cron-parser",
  slug: "cron-parser",
  name: "Cron Expression Parser",
  description: "Read, build and check cron expressions for Unix and Quartz, and see the next runs.",
  category: "devops",
  tags: ["cron", "crontab", "quartz"],
  keywords: [
    "schedule",
    "scheduler",
    "job",
    "cronjob",
    "kubernetes",
    "spring",
    "next run",
    "generator",
    "builder",
    "time zone",
    "daylight saving",
  ],
  icon: "calendar",
  status: "beta",
  runsOn: "client",
  addedAt: "2026-12-14",
  featured: true,
  related: ["timestamp-converter"],
});
