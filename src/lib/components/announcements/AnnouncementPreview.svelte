<script lang="ts">
  import { Button } from "#lib/components/ui/button";
  import { Badge } from "#lib/components/ui/badge";
  import { Eye, ExternalLink } from "@lucide/svelte";
  import { priorityLabels } from "#lib/types";

  let {
    priority,
    title,
    body,
    linkLabel,
    previewUrl,
    previewSource,
  }: {
    priority: string;
    title: string;
    body: string;
    linkLabel: string;
    previewUrl: string | null;
    previewSource: string | null;
  } = $props();
</script>

<aside class="flex flex-col gap-3 lg:sticky lg:top-0 lg:self-start">
  <p
    class="flex items-center gap-2 text-sm font-medium text-muted-foreground"
  >
    <Eye aria-hidden="true" class="size-4" />ตัวอย่างป๊อปอัป
  </p>
  <div
    class="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5"
  >
    <Badge
      variant={priority === "emergency" ? "destructive" : "secondary"}
      >{priorityLabels[priority as keyof typeof priorityLabels] ||
        "ทั่วไป"}</Badge
    >
    <h3 class="break-words text-lg font-semibold">
      {title || "หัวข้อประกาศ"}
    </h3>
    <p
      class="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground"
    >
      {body || "ข้อความประกาศจะแสดงที่นี่"}
    </p>
    {#if previewUrl}<Button
        href={previewUrl}
        target="_blank"
        rel="noopener noreferrer"
        class="min-h-11"
        >{linkLabel || "เปิดลิงก์"}<ExternalLink
          data-icon="inline-end"
        /></Button
      >{/if}
    {#if previewSource}<Button
        href={previewSource}
        target="_blank"
        rel="noopener noreferrer"
        variant="outline"
        class="min-h-11"
        >อ่านข้อมูลอ้างอิง<ExternalLink data-icon="inline-end" /></Button
      >{/if}
    <Button type="button" variant="secondary" disabled class="min-h-11"
      >รับทราบ</Button
    >
  </div>
  <p class="text-xs leading-relaxed text-muted-foreground">
    ปิดแล้วจะไม่เด้งซ้ำระหว่างอยู่ในเว็บ แต่จะขึ้นอีกครั้งเมื่อเปิดหรือรีโหลดเว็บ
  </p>
</aside>
