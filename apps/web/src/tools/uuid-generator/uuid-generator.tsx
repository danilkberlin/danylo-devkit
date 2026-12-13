"use client";

import { useTranslations } from "next-intl";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { GeneratePanel } from "./generate-panel";
import { InspectPanel } from "./inspect-panel";

export default function UuidGenerator() {
  const t = useTranslations("uuidGenerator");

  return (
    <Tabs defaultValue="generate" className="gap-3">
      <TabsList aria-label={t("mode")}>
        <TabsTrigger value="generate">{t("generateMode")}</TabsTrigger>
        <TabsTrigger value="inspect">{t("inspectMode")}</TabsTrigger>
      </TabsList>
      <TabsContent value="generate" className="text-base">
        <GeneratePanel />
      </TabsContent>
      <TabsContent value="inspect" className="text-base">
        <InspectPanel />
      </TabsContent>
    </Tabs>
  );
}
