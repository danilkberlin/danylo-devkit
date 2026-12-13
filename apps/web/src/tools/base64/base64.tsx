"use client";

import { useTranslations } from "next-intl";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { DecodePanel } from "./decode-panel";
import { EncodePanel } from "./encode-panel";

export default function Base64() {
  const t = useTranslations("base64");

  return (
    <Tabs defaultValue="encode" className="gap-3">
      <TabsList aria-label={t("mode")}>
        <TabsTrigger value="encode">{t("encode")}</TabsTrigger>
        <TabsTrigger value="decode">{t("decode")}</TabsTrigger>
      </TabsList>
      <TabsContent value="encode" className="text-base">
        <EncodePanel />
      </TabsContent>
      <TabsContent value="decode" className="text-base">
        <DecodePanel />
      </TabsContent>
    </Tabs>
  );
}
