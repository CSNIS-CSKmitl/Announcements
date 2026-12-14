<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Dialog from "$lib/components/ui/dialog";
  import * as Alert from "$lib/components/ui/alert";
  import { Button } from "$lib/components/ui/button";
  import { Spinner } from "$lib/components/ui/spinner";
  import { Send, Save } from "@lucide/svelte";
  import { type Announcement } from "$lib/types";
  import { safeUrl } from "$lib/validation.mjs";
  import { toast } from "$lib/toast";
  import { extractErrorMessage } from "$lib/error";
  import AnnouncementFormFields from "./AnnouncementFormFields.svelte";
  import AnnouncementPreview from "./AnnouncementPreview.svelte";

  type Values = Record<string, unknown>;

  let {
    open = $bindable(false),
    item = null,
    errors = {},
    values = null,
    message = "",
  }: {
    open?: boolean;
    item?: Announcement | null;
    errors?: Record<string, string>;
    values?: Values | null;
    message?: string;
  } = $props();

  let title = $state(""),
    body = $state(""),
    priority = $state("info");
  let all = $state(true),
    selected = $state<string[]>([]);
  let start = $state(""),
    end = $state(""),
    linkLabel = $state(""),
    linkUrl = $state(""),
    sourceUrl = $state("");
  let pending = $state(false);

  function localTime(value: unknown) {
    if (!value || typeof value !== "string") return "";
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return value;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed)
      ? new Date(parsed + 7 * 3600000).toISOString().slice(0, 16)
      : "";
  }

  $effect(() => {
    if (!open) return;
    const draft = values || item;
    title = String(draft?.title || "");
    body = String(draft?.body || "");
    priority = String(draft?.priority || "info");
    const targets = Array.isArray(draft?.targets)
      ? ([...draft.targets] as string[])
      : ["all"];
    all = targets.includes("all");
    selected = targets.filter((target) => target !== "all");
    start = localTime(draft?.start_at);
    end = localTime(draft?.end_at);
    linkLabel = String(draft?.link_label || "");
    linkUrl = String(draft?.link_url || "");
    sourceUrl = String(draft?.source_url || "");
  });

  let previewUrl = $derived(safeUrl(linkUrl));
  let previewSource = $derived(safeUrl(sourceUrl));
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="max-h-[92dvh] overflow-y-auto sm:max-w-4xl">
    <Dialog.Header
      ><Dialog.Title>{item ? "แก้ไขประกาศ" : "สร้างประกาศใหม่"}</Dialog.Title
      ><Dialog.Description
        >ผู้เข้าชมเห็นได้โดยไม่ต้องล็อกอิน
        และแสดงทุกครั้งที่เปิดหรือรีโหลดเว็บ</Dialog.Description
      ></Dialog.Header
    >
    <form
      method="POST"
      action="?/save"
      use:enhance={() => {
        pending = true;
        return async ({ result, update }) => {
          try {
            await update({ reset: false });
            if (result.type === "success") {
              const msg =
                result.data &&
                typeof result.data === "object" &&
                "message" in result.data
                  ? String(result.data.message || "")
                  : "";
              toast.success(msg || "บันทึกประกาศแล้ว");
            } else if (result.type === "failure") {
              toast.error(
                extractErrorMessage(result.data, "บันทึกประกาศไม่สำเร็จ"),
              );
            } else if (result.type === "error") {
              toast.error(
                extractErrorMessage(
                  result.error,
                  "เกิดข้อผิดพลาดในการบันทึกประกาศ",
                ),
              );
            }
          } finally {
            pending = false;
          }
        };
      }}
      class="flex flex-col gap-6"
    >
      <input type="hidden" name="id" value={item?.id || ""} /><input
        type="hidden"
        name="revision"
        value={item?.revision || ""}
      />
      <input type="hidden" name="priority" value={priority} />
      {#if all}<input
          type="hidden"
          name="targets"
          value="all"
        />{:else}{#each selected as target}<input
            type="hidden"
            name="targets"
            value={target}
          />{/each}{/if}
      {#if message}<Alert.Root variant="destructive"
          ><Alert.Title>บันทึกไม่ได้</Alert.Title><Alert.Description
            >{message}</Alert.Description
          ></Alert.Root
        >{/if}
      <div class="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <AnnouncementFormFields
          bind:title
          bind:body
          bind:priority
          bind:all
          bind:selected
          bind:start
          bind:end
          bind:linkLabel
          bind:linkUrl
          bind:sourceUrl
          {errors}
        />
        <AnnouncementPreview
          {priority}
          {title}
          {body}
          {linkLabel}
          {previewUrl}
          {previewSource}
        />
      </div>
      <Dialog.Footer class="flex-wrap gap-2"
        ><Button
          type="button"
          variant="ghost"
          onclick={() => (open = false)}
          disabled={pending}
          class="min-h-11">ยกเลิก</Button
        ><Button
          type="submit"
          name="intent"
          value="draft"
          variant="outline"
          disabled={pending}
          class="min-h-11"
          >{#if pending}<Spinner data-icon="inline-start" />{:else}<Save
              data-icon="inline-start"
            />{/if}บันทึกฉบับร่าง</Button
        ><Button
          type="submit"
          name="intent"
          value="published"
          disabled={pending}
          class="min-h-11"
          >{#if pending}<Spinner data-icon="inline-start" />{:else}<Send
              data-icon="inline-start"
            />{/if}{item ? "บันทึกและเผยแพร่" : "เผยแพร่ประกาศ"}</Button
        ></Dialog.Footer
      >
    </form>
  </Dialog.Content>
</Dialog.Root>
