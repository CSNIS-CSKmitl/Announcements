<script lang="ts">
  import { onMount } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import * as Card from "$lib/components/ui/card";
  import * as Alert from "$lib/components/ui/alert";
  import * as Empty from "$lib/components/ui/empty";
  import * as Select from "$lib/components/ui/select";
  import { Input } from "$lib/components/ui/input";
  import { Button } from "$lib/components/ui/button";
  import { toast } from "$lib/toast";
  import { extractErrorMessage } from "$lib/error";
  import { Plus, RefreshCw, Megaphone } from "@lucide/svelte";
  import {
    AnnouncementEditor,
    AnnouncementCard,
    AnnouncementListSkeleton,
  } from "$lib/components/announcements";
  import { AnnouncementStats } from "$lib/components/stats";
  import {
    filterAnnouncements,
    type DrilldownFilter,
    type TimeRange,
  } from "$lib/stats.mjs";
  import type { Announcement } from "$lib/types";
  import type { PageData, ActionData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();
  let search = $state(""),
    filter = $state<DrilldownFilter>("all"),
    range = $state<TimeRange>("all"),
    realtime = $state(false),
    editorOpen = $state(false),
    editing = $state<Announcement | null>(null);
  let editorValues = $state<Record<string, unknown> | null>(null),
    editorErrors = $state<Record<string, string>>({}),
    editorMessage = $state("");
  let now = $state(Date.now()),
    refreshing = $state(false),
    archivingId = $state<string | null>(null);

  const filterOptions: Array<{ value: DrilldownFilter; label: string }> = [
    { value: "all", label: "ทุกสถานะ" },
    { value: "active", label: "กำลังแสดง" },
    { value: "scheduled", label: "รอกำหนดเวลา" },
    { value: "draft", label: "ฉบับร่าง" },
    { value: "expired", label: "หมดอายุ" },
    { value: "inactive", label: "ปิดประกาศ" },
    { value: "urgent", label: "ประกาศฉุกเฉิน" },
  ];

  const filterLabelMap = Object.fromEntries(
    filterOptions.map((opt) => [opt.value, opt.label]),
  ) as Record<DrilldownFilter, string>;

  let visible = $derived(
    filterAnnouncements(data.items, {
      range,
      drilldown: filter,
      search,
      now,
    }) as Announcement[],
  );

  onMount(() => {
    const timer = setInterval(() => {
      now = Date.now();
      if (realtime && !refreshing && document.visibilityState === "visible") {
        void refresh();
      }
    }, 15000);
    return () => clearInterval(timer);
  });

  $effect(() => {
    if (form?.ok) editorOpen = false;
    else if (form && "values" in form && form.values) {
      editorValues = form.values;
      editorErrors = "errors" in form ? form.errors || {} : {};
      editorMessage = form.message || "";
      editorOpen = true;
    }
  });

  function edit(item: Announcement | null) {
    editing = item;
    editorValues = null;
    editorErrors = {};
    editorMessage = "";
    editorOpen = true;
  }

  async function refresh(notify = false) {
    refreshing = true;
    try {
      await invalidateAll();
      now = Date.now();
      if (notify) toast.success("อัปเดตข้อมูลประกาศล่าสุดแล้ว");
    } catch (cause) {
      console.error("Failed to refresh announcements:", cause);
      if (notify)
        toast.error(
          extractErrorMessage(
            cause,
            "รีเฟรชข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง",
          ),
        );
    } finally {
      refreshing = false;
    }
  }

  function formatDate(value: string) {
    return value
      ? new Intl.DateTimeFormat("th-TH", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Asia/Bangkok",
        }).format(new Date(value))
      : "";
  }
</script>

<div class="flex flex-col gap-6">
  <div class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div class="flex flex-col gap-1.5">
      <span class="font-mono text-xs text-primary"
        >CS KMITL · ศูนย์ประกาศกลาง</span
      >
      <h1 class="text-2xl font-semibold tracking-tight text-foreground">
        จัดการและเผยแพร่ข่าวสาร
      </h1>
      <p class="text-xs leading-relaxed text-muted-foreground">
        จัดการข่าวสารสำคัญ เลือกปลายทางระบบเป้าหมาย และกำหนดกรอบเวลาแสดงผล
      </p>
    </div>
    <Button
      onclick={() => edit(null)}
      disabled={data.setupRequired || !!data.loadError}
      class="h-9 px-4 text-xs font-medium"
      ><Plus data-icon="inline-start" />สร้างประกาศใหม่</Button
    >
  </div>
  {#if data.setupRequired}<Alert.Root
      ><Alert.Title>ยังไม่ได้ตั้งค่าฐานข้อมูลประกาศ</Alert.Title
      ><Alert.Description
        >ให้ผู้ดูแลติดตั้ง collection announcements
        ตามคู่มือของโปรเจกต์ก่อนเริ่มเผยแพร่</Alert.Description
      ></Alert.Root
    >{/if}
  {#if data.loadError}<Alert.Root variant="destructive"
      ><Alert.Title>โหลดข้อมูลไม่ได้</Alert.Title><Alert.Description
        >{data.loadError}</Alert.Description
      ></Alert.Root
    >{/if}
  {#if form?.message && !editorOpen}<Alert.Root
      variant={form.ok ? "default" : "destructive"}
      ><Alert.Title
        >{form.ok ? "ดำเนินการสำเร็จ" : "ดำเนินการไม่สำเร็จ"}</Alert.Title
      ><Alert.Description>{form.message}</Alert.Description></Alert.Root
    >{/if}
  <AnnouncementStats
    items={data.items}
    reads={data.reads}
    readsConfigured={data.readsConfigured}
    {now}
    bind:range
    bind:drilldown={filter}
    bind:realtime
    loading={refreshing}
    error={data.loadError}
    setupRequired={data.setupRequired}
    lastUpdated={data.loadedAt}
    onRefresh={() => refresh(true)}
  />
  <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
    <section class="flex min-w-0 flex-col gap-4" aria-label="รายการประกาศ">
      <div class="flex flex-col gap-3 sm:flex-row">
        <Input
          aria-label="ค้นหาประกาศ"
          placeholder="ค้นหาหัวข้อหรือข้อความ…"
          bind:value={search}
          class="h-9 flex-1 text-xs"
        /><Select.Root type="single" bind:value={filter}
          ><Select.Trigger
            class="h-9 w-full sm:w-48 text-xs"
            aria-label="กรองสถานะ"
            >{filterLabelMap[filter] || "ทุกสถานะ"}</Select.Trigger
          ><Select.Content
            ><Select.Group
              >{#each filterOptions as opt (opt.value)}<Select.Item
                  value={opt.value}>{opt.label}</Select.Item
                >{/each}</Select.Group
            ></Select.Content
          ></Select.Root
        ><Button
          variant="outline"
          onclick={() => refresh(true)}
          disabled={refreshing}
          aria-label="โหลดประกาศใหม่"
          class="h-9 text-xs font-medium"
          ><RefreshCw
            data-icon="inline-start"
            class={refreshing ? "animate-spin" : ""}
          />รีเฟรช</Button
        >
      </div>
      <div
        class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
      >
        <p>{visible.length} รายการ · เวลาประเทศไทย</p>
        {#if filter !== "all" || range !== "all" || search}
          <button
            type="button"
            onclick={() => {
              filter = "all";
              range = "all";
              search = "";
            }}
            class="text-primary underline-offset-4 hover:underline"
          >
            ล้างตัวกรองทั้งหมด
          </button>
        {/if}
      </div>
      {#if refreshing && visible.length === 0}
        <AnnouncementListSkeleton />
      {:else}
        {#each visible as item (item.id)}
          <AnnouncementCard
            {item}
            {now}
            bind:archivingId
            onEdit={edit}
            {formatDate}
          />
        {:else}<Empty.Root class="border border-dashed border-border bg-card"
            ><Empty.Header
              ><Empty.Media variant="icon"><Megaphone /></Empty.Media><Empty.Title
                >{search || filter !== "all" || range !== "all"
                  ? "ไม่พบประกาศที่ตรงกัน"
                  : "เริ่มประกาศแรกของคุณ"}</Empty.Title
              ><Empty.Description
                >{search || filter !== "all" || range !== "all"
                  ? "ลองเปลี่ยนคำค้นหา ช่วงเวลา หรือตัวกรองสถานะ"
                  : "เขียนครั้งเดียว แล้วเผยแพร่ไปยังเว็บที่ต้องการ"}</Empty.Description
              ></Empty.Header
            ><Empty.Content
              ><Button
                onclick={() => edit(null)}
                disabled={data.setupRequired || !!data.loadError}
                class="min-h-11"
                ><Plus data-icon="inline-start" />สร้างประกาศใหม่</Button
              ></Empty.Content
            ></Empty.Root
          >{/each}
      {/if}
    </section>
    <aside class="flex flex-col gap-4">
      <Card.Root
        ><Card.Header
          ><Card.Title>ก่อนเผยแพร่</Card.Title><Card.Description
            >ช่วยให้ประกาศถึงคนที่ต้องการได้ชัดเจน</Card.Description
          ></Card.Header
        ><Card.Content
          ><ol
            class="flex list-decimal flex-col gap-3 pl-4 text-sm leading-relaxed text-muted-foreground"
          >
            <li>ตรวจหัวข้อ ข้อความ และลิงก์</li>
            <li>เลือกปลายทางประกาศและความสำคัญ</li>
            <li>ตั้งเวลาเริ่มและหมดอายุถ้ามี</li>
            <li>ดูตัวอย่าง แล้วกดเผยแพร่</li>
          </ol></Card.Content
        ><Card.Footer></Card.Footer></Card.Root
      >
    </aside>
  </div>
</div>
<AnnouncementEditor
  bind:open={editorOpen}
  item={editing}
  values={editorValues}
  errors={editorErrors}
  message={editorMessage}
/>
