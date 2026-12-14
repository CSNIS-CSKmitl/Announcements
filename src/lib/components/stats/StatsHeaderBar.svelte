<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import { RefreshCw } from '@lucide/svelte';
  import { TIME_RANGES, type TimeRange } from '$lib/stats.mjs';
  import { toast } from '$lib/toast';

  let {
    range = $bindable<TimeRange>('all'),
    realtime = $bindable(false),
    loading = false,
    lastUpdated = '',
    onRefresh
  }: {
    range?: TimeRange;
    realtime?: boolean;
    loading?: boolean;
    lastUpdated?: string;
    onRefresh?: () => void | Promise<void>;
  } = $props();

  function formatUpdatedTime(value: string) {
    if (!value) return 'เมื่อสักครู่';
    const parsed = Date.parse(value);
    if (!Number.isFinite(parsed)) return 'เมื่อสักครู่';
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'short',
      timeStyle: 'medium',
      timeZone: 'Asia/Bangkok'
    }).format(new Date(parsed));
  }
</script>

<div class="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
  <div class="flex flex-wrap items-center gap-2.5">
    <h2 class="text-base font-semibold">ภาพรวมสถิติประกาศ</h2>
    <button
      type="button"
      onclick={() => {
        realtime = !realtime;
        toast.info(
          realtime
            ? 'เปิดโหมดอัปเดตอัตโนมัติ (Realtime)'
            : 'สลับเป็นโหมดข้อมูลคงที่ (Snapshot)'
        );
      }}
      class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors {realtime
        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
        : 'border-border bg-muted text-muted-foreground'}"
      title="คลิกเพื่อสลับโหมดอัปเดตอัตโนมัติ (Realtime) และโหมดข้อมูลคงที่ (Snapshot)"
    >
      <span
        class="size-2 rounded-full {realtime
          ? ' bg-emerald-500'
          : 'bg-muted-foreground'}"
      ></span>
      {realtime ? 'Realtime' : 'Snapshot'}
    </button>
    <span class="text-xs text-muted-foreground">
      อัปเดตล่าสุด {formatUpdatedTime(lastUpdated)}
    </span>
  </div>

  <div class="flex flex-wrap items-center gap-2">
    <div
      class="inline-flex flex-wrap rounded-lg border border-border bg-muted/40 p-1"
      role="group"
      aria-label="เลือกช่วงเวลาสถิติ"
    >
      {#each TIME_RANGES as item (item.id)}
        <button
          type="button"
          onclick={() => (range = item.id)}
          aria-pressed={range === item.id}
          class="rounded-md px-2.5 py-1 text-xs font-medium transition-colors {range === item.id
            ? 'bg-primary text-primary-foreground shadow-xs'
            : 'text-muted-foreground hover:text-foreground'}"
        >
          {item.label}
        </button>
      {/each}
    </div>

    {#if onRefresh}
      <Button
        variant="outline"
        size="sm"
        onclick={onRefresh}
        disabled={loading}
        aria-label="รีเฟรชสถิติ"
        class="h-8 gap-1.5 text-xs"
      >
        <RefreshCw class="size-3.5 {loading ? 'animate-spin' : ''}" />
        รีเฟรช
      </Button>
    {/if}
  </div>
</div>
