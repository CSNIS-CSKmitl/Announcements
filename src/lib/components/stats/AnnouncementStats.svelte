<script lang="ts">
  import * as Card from '#lib/components/ui/card';
  import { Button } from '#lib/components/ui/button';
  import {
    AlertTriangle,
    Archive,
    CalendarClock,
    Clock,
    FileText,
    Megaphone,
    Radio,
    RefreshCw,
    Siren
  } from '@lucide/svelte';
  import {
    calculateAnnouncementStats,
    type DrilldownFilter,
    type TimeRange
  } from '#lib/stats.mjs';
  import { type Announcement, type AnnouncementRead } from '#lib/types';
  import StatsHeaderBar from './StatsHeaderBar.svelte';
  import StatsOverviewGrid from './StatsOverviewGrid.svelte';

  let {
    items = [],
    reads = [],
    readsConfigured = false,
    now = Date.now(),
    range = $bindable<TimeRange>('all'),
    drilldown = $bindable<DrilldownFilter>('all'),
    loading = false,
    error = '',
    setupRequired = false,
    lastUpdated = '',
    realtime = $bindable(false),
    onRefresh
  }: {
    items: Announcement[];
    reads?: AnnouncementRead[];
    readsConfigured?: boolean;
    now: number;
    range?: TimeRange;
    drilldown?: DrilldownFilter;
    loading?: boolean;
    error?: string;
    setupRequired?: boolean;
    lastUpdated?: string;
    realtime?: boolean;
    onRefresh?: () => void | Promise<void>;
  } = $props();

  const computed = $derived(calculateAnnouncementStats(items, reads, { range, now }));

  const cards = $derived([
    {
      key: 'all' as DrilldownFilter,
      label: 'ประกาศทั้งหมด',
      count: computed.total,
      sub: `เผยแพร่ ${computed.publishedCount} รายการ`,
      icon: Megaphone
    },
    {
      key: 'active' as DrilldownFilter,
      label: 'กำลังแสดง',
      count: computed.active,
      sub: 'แสดงผลบนเว็บปลายทาง',
      icon: Radio
    },
    {
      key: 'scheduled' as DrilldownFilter,
      label: 'รอกำหนดเวลา',
      count: computed.scheduled,
      sub: 'รอถึงเวลาเริ่มแสดง',
      icon: CalendarClock
    },
    {
      key: 'draft' as DrilldownFilter,
      label: 'ฉบับร่าง',
      count: computed.draft,
      sub: 'ยังไม่เผยแพร่',
      icon: FileText
    },
    {
      key: 'expired' as DrilldownFilter,
      label: 'หมดอายุ',
      count: computed.expired,
      sub: 'ครบกำหนดเวลาแสดง',
      icon: Clock
    },
    {
      key: 'inactive' as DrilldownFilter,
      label: 'ปิดประกาศ',
      count: computed.inactive,
      sub: 'เก็บเข้าคลังแล้ว',
      icon: Archive
    },
    {
      key: 'urgent' as DrilldownFilter,
      label: 'ประกาศฉุกเฉิน',
      count: computed.urgent,
      sub: `สำคัญ ${computed.important} รายการ`,
      icon: Siren
    }
  ]);

  const maxTrendValue = $derived(
    Math.max(
      1,
      ...computed.trend.map((point) => Math.max(point.announcements, point.reads))
    )
  );
</script>

<section class="flex flex-col gap-4" aria-label="สถิติประกาศ">
  <StatsHeaderBar
    bind:range
    bind:realtime
    {loading}
    {lastUpdated}
    {onRefresh}
  />

  <!-- Error / Setup / Loading handling instead of showing false 0s -->
  {#if error || setupRequired}
    <Card.Root class="border-destructive/50 bg-destructive/5">
      <Card.Header class="flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <AlertTriangle class="size-5 shrink-0 text-destructive" />
          <div>
            <Card.Title class="text-base text-destructive">โหลดข้อมูลไม่ได้</Card.Title>
            <Card.Description>
              {error || 'ยังไม่ได้ตั้งค่าฐานข้อมูลประกาศ จึงไม่สามารถคำนวณสถิติได้ในขณะนี้'}
            </Card.Description>
          </div>
        </div>
        {#if onRefresh}
          <Button variant="outline" size="sm" onclick={onRefresh} disabled={loading}>
            <RefreshCw class="size-3.5" />ลองใหม่
          </Button>
        {/if}
      </Card.Header>
    </Card.Root>
  {:else if loading && items.length === 0}
    <div class="flex flex-col gap-4" aria-busy="true" aria-label="กำลังโหลดสถิติประกาศ">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {#each Array(7) as _, i (i)}
          <Card.Root class="animate-pulse">
            <Card.Header class="flex-row items-start justify-between pb-2">
              <div class="h-3.5 w-20 rounded bg-muted"></div>
              <div class="size-4 rounded bg-muted"></div>
            </Card.Header>
            <Card.Content>
              <div class="h-7 w-12 rounded bg-muted"></div>
              <div class="mt-2 h-3 w-24 rounded bg-muted"></div>
            </Card.Content>
          </Card.Root>
        {/each}
      </div>
      <div class="grid gap-4 lg:grid-cols-12">
        {#each Array(3) as _, i (i)}
          <Card.Root class="animate-pulse lg:col-span-4">
            <Card.Header class="pb-2">
              <div class="h-4 w-36 rounded bg-muted"></div>
              <div class="mt-1.5 h-3 w-48 rounded bg-muted"></div>
            </Card.Header>
            <Card.Content>
              <div class="h-20 w-full rounded-lg bg-muted"></div>
            </Card.Content>
          </Card.Root>
        {/each}
      </div>
    </div>
  {:else}
    <StatsOverviewGrid
      {cards}
      {computed}
      {maxTrendValue}
      bind:drilldown
      {loading}
      {readsConfigured}
    />
  {/if}
</section>
