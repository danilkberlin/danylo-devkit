"use client";

import { useTranslations } from "next-intl";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ConvertPanel } from "./convert-panel";
import { ParsePanel } from "./parse-panel";

export default function UrlEncoder() {
  const t = useTranslations("urlEncoder");

  return (
    <Tabs defaultValue="encode" className="gap-3">
      <TabsList aria-label={t("mode")}>
        <TabsTrigger value="encode">{t("encode")}</TabsTrigger>
        <TabsTrigger value="decode">{t("decode")}</TabsTrigger>
        <TabsTrigger value="parse">{t("parse")}</TabsTrigger>
      </TabsList>
      <TabsContent value="encode" className="text-base">
        <ConvertPanel direction="encode" />
      </TabsContent>
      <TabsContent value="decode" className="text-base">
        <ConvertPanel direction="decode" />
      </TabsContent>
      <TabsContent value="parse" className="text-base">
        <ParsePanel />
      </TabsContent>
    </Tabs>
  );
}
