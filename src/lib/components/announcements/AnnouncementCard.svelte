<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { Spinner } from "$lib/components/ui/spinner";
  import { toast } from "$lib/toast";
  import { extractErrorMessage } from "$lib/error";
  import { Pencil, Archive, Globe } from "@lucide/svelte";
  import {
    displayState,
    targetLabel,
    priorityLabels,
    type Announcement,
  } from "$lib/types";

  let {
    item,
    now,
    archivingId = $bindable<string | null>(null),
    onEdit,
    formatDate,
  }: {
    item: Announcement;
    now: number;
    archivingId?: string | null;
    onEdit: (item: Announcement) => void;
    formatDate: (value: string) => string;
  } = $props();

  let state = $derived(displayState(item, now));
</script>

<Card.Root
  ><Card.Header
    ><div class="mb-2 flex flex-wrap items-center gap-2">
      <Badge
        variant={item.priority === "emergency" ? "destructive" : "secondary"}
        >{priorityLabels[item.priority]}</Badge
      ><Badge variant={state === "กำลังแสดง" ? "default" : "outline"}
        >{state}</Badge
      >
    </div>
    <Card.Title>{item.title}</Card.Title><Card.Description
      ><span class="flex items-center gap-1.5"
        ><Globe aria-hidden="true" class="size-3.5" />{targetLabel(
          item.targets,
        )}</span
      ></Card.Description
    ></Card.Header
  ><Card.Content
    ><p
      class="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground"
    >
      {item.body}
    </p>
    <p class="mt-4 text-xs leading-relaxed text-muted-foreground">
      {item.start_at
        ? `เริ่ม ${formatDate(item.start_at)}`
        : "เริ่มทันทีเมื่อเผยแพร่"} · {item.end_at
        ? `ถึง ${formatDate(item.end_at)}`
        : "ไม่กำหนดวันหมดอายุ"}
    </p></Card.Content
  ><Card.Footer class="flex-wrap justify-between gap-3"
    ><span class="text-xs text-muted-foreground"
      >เพิ่มโดย {item.expand?.created_by?.name ||
        item.expand?.created_by?.email ||
        item.created_by ||
        "-"} · แก้ไขโดย {item.expand?.updated_by?.name ||
        item.expand?.updated_by?.email ||
        item.updated_by ||
        "-"}<br />อนุมัติโดย {item.expand?.approved_by?.name ||
        item.expand?.approved_by?.email ||
        item.approved_by ||
        "-"}{item.approved_at ? ` · ${formatDate(item.approved_at)}` : ""}<br
      />แก้ไขล่าสุด {formatDate(item.updated)}</span
    >
    <div class="flex flex-wrap gap-2">
      <Button
        variant="outline"
        onclick={() => onEdit(item)}
        class="min-h-11"
        ><Pencil data-icon="inline-start" />แก้ไข</Button
      >{#if item.status !== "archived"}<form
          method="POST"
          action="?/archive"
          use:enhance={() => {
            archivingId = item.id;
            return async ({ result, update }) => {
              try {
                await update();
                if (result.type === "success") {
                  const msg =
                    result.data &&
                    typeof result.data === "object" &&
                    "message" in result.data
                      ? String(result.data.message || "")
                      : "";
                  toast.success(msg || "ปิดประกาศแล้ว");
                } else if (result.type === "failure") {
                  toast.error(
                    extractErrorMessage(result.data, "ปิดประกาศไม่สำเร็จ"),
                  );
                } else if (result.type === "error") {
                  toast.error(
                    extractErrorMessage(
                      result.error,
                      "เกิดข้อผิดพลาดในการปิดประกาศ",
                    ),
                  );
                }
              } finally {
                archivingId = null;
              }
            };
          }}
        >
          <input type="hidden" name="id" value={item.id} /><input
            type="hidden"
            name="revision"
            value={item.revision}
          /><Button
            type="submit"
            variant="ghost"
            disabled={archivingId === item.id}
            class="min-h-11"
            >{#if archivingId === item.id}<Spinner
                data-icon="inline-start"
              />{:else}<Archive data-icon="inline-start" />{/if}ปิดประกาศ</Button
          >
        </form>{/if}
    </div></Card.Footer
  ></Card.Root
>
