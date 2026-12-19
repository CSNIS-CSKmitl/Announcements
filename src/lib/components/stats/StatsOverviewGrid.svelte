<script lang="ts">
  import * as Card from '#lib/components/ui/card';
  import { Badge } from '#lib/components/ui/badge';
  import { BarChart3, Eye, Globe, type Megaphone } from '@lucide/svelte';
  import {
    calculateAnnouncementStats,
    KNOWN_SITES,
    type DrilldownFilter
  } from '#lib/stats.mjs';

  type StatCardItem = {
    key: DrilldownFilter;
    label: string;
    count: number;
    sub: string;
    icon: typeof Megaphone;
  };

  type ComputedStats = ReturnType<typeof calculateAnnouncementStats>;

  let {
    cards,
    computed,
    maxTrendValue,
    drilldown = $bindable<DrilldownFilter>('all'),
    loading = false,
    readsConfigured = false
  }: {
    cards: StatCardItem[];
    computed: ComputedStats;
    maxTrendValue: number;
    drilldown?: DrilldownFilter;
    loading?: boolean;
    readsConfigured?: boolean;
  } = $props();

  function selectCard(key: DrilldownFilter) {
    drilldown = drilldown === key && key !== 'all' ? 'all' : key;
  }
</script>

<!-- Clickable Drill-down Status Cards -->
<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
  {#each cards as stat (stat.key)}
    {@const selected = drilldown === stat.key}
    <button
      type="button"
      onclick={() => selectCard(stat.key)}
      aria-pressed={selected}
      class="group text-left focus-visible:outline-2 focus-visible:outline-primary rounded-xl transition-colors"
    >
      <Card.Root
        class="h-full transition-colors hover:border-primary/60 {selected
          ? 'border-primary ring-2 ring-primary/25 bg-primary/5'
          : ''}"
      >
        <Card.Header class="flex-row items-start justify-between pb-2">
          <Card.Title class="text-xs font-medium text-muted-foreground group-hover:text-foreground">
            {stat.label}
          </Card.Title>
          <stat.icon
            aria-hidden="true"
            class="size-4 shrink-0 {stat.key === 'urgent' && stat.count > 0
              ? 'text-destructive'
              : selected
                ? 'text-primary'
                : 'text-muted-foreground'}"
          />
          <Card.Description class="sr-only">จำนวน{stat.label}</Card.Description>
        </Card.Header>
        <Card.Content>
          <p class="text-2xl font-semibold tabular-nums">
            {#if loading}
              <span
                class="inline-block h-7 w-12 animate-pulse rounded bg-muted align-middle"
                aria-label="กำลังโหลด"
              ></span>
            {:else}
              {stat.count.toLocaleString()}
            {/if}
          </p>
          <p class="mt-1 text-[11px] text-muted-foreground">{stat.sub}</p>
        </Card.Content>
        <Card.Footer class="sr-only">{stat.label} {stat.count} รายการ</Card.Footer>
      </Card.Root>
    </button>
  {/each}
</div>

<!-- App-specific metrics + Trend Chart -->
<div class="grid gap-4 lg:grid-cols-12">
  <!-- App-specific metric 1: Target sites / Audience coverage -->
  <Card.Root class="lg:col-span-4">
    <Card.Header class="pb-2">
      <div class="flex items-center justify-between">
        <Card.Title class="text-sm font-medium">จำนวนผู้รับ / ไซต์เป้าหมาย</Card.Title>
        <Globe class="size-4 text-muted-foreground" />
      </div>
      <Card.Description class="text-xs">ความครอบคลุมของระบบปลายทาง</Card.Description>
    </Card.Header>
    <Card.Content class="flex flex-col gap-3">
      <div class="flex items-baseline gap-2">
        <span class="text-2xl font-semibold tabular-nums">
          {computed.targetSitesCount} / {computed.totalKnownSites}
        </span>
        <span class="text-xs text-muted-foreground">ไซต์ที่ได้รับประกาศ</span>
      </div>
      <div class="flex flex-wrap gap-1.5">
        {#each KNOWN_SITES as site (site.id)}
          <Badge variant={computed.bySite[site.id] > 0 ? 'secondary' : 'outline'} class="text-xs">
            {site.name}: {computed.bySite[site.id] ?? 0}
          </Badge>
        {/each}
      </div>
    </Card.Content>
  </Card.Root>

  <!-- App-specific metric 2: Emergency/Urgent & Read rate -->
  <Card.Root class="lg:col-span-4">
    <Card.Header class="pb-2">
      <div class="flex items-center justify-between">
        <Card.Title class="text-sm font-medium">จำนวนการอ่าน & อัตราการอ่านเฉลี่ย</Card.Title>
        <Eye class="size-4 text-muted-foreground" />
      </div>
      <Card.Description class="text-xs">
        {readsConfigured
          ? 'ข้อมูลจาก announcement_reads'
          : 'พร้อมบันทึกเมื่อเปิดใช้งาน announcement_reads'}
      </Card.Description>
    </Card.Header>
    <Card.Content class="grid grid-cols-2 gap-3">
      <div>
        <p class="text-xs text-muted-foreground">จำนวนการอ่านทั้งหมด</p>
        <p class="mt-0.5 text-2xl font-semibold tabular-nums">
          {computed.totalReads.toLocaleString()}
        </p>
        <p class="text-[11px] text-muted-foreground">
          ผู้ชม {computed.uniqueReaders.toLocaleString()} คน · อ่านแล้ว {computed.readRatePercent}%
        </p>
      </div>
      <div>
        <p class="text-xs text-muted-foreground">อัตราการอ่านเฉลี่ยต่อประกาศ</p>
        <p class="mt-0.5 text-2xl font-semibold tabular-nums">
          {computed.avgReadsPerAnnouncement.toLocaleString()}
        </p>
        <p class="text-[11px] text-muted-foreground">
          ฉุกเฉิน/สำคัญ {computed.urgentAndImportant} รายการ
        </p>
      </div>
    </Card.Content>
  </Card.Root>

  <!-- Trend Chart: Announcements & Reads over time -->
  <Card.Root class="lg:col-span-4">
    <Card.Header class="pb-2">
      <div class="flex items-center justify-between">
        <Card.Title class="text-sm font-medium">แนวโน้มประกาศและการอ่าน</Card.Title>
        <BarChart3 class="size-4 text-muted-foreground" />
      </div>
      <Card.Description class="flex items-center gap-3 text-xs">
        <span class="inline-flex items-center gap-1">
          <span class="size-2 rounded-xs bg-primary"></span>ประกาศ
        </span>
        <span class="inline-flex items-center gap-1">
          <span class="size-2 rounded-xs bg-emerald-500"></span>การอ่าน
        </span>
      </Card.Description>
    </Card.Header>
    <Card.Content>
      <div class="flex h-28 items-end gap-2 pt-2" role="img" aria-label="กราฟแนวโน้มประกาศและการอ่าน">
        {#each computed.trend as point (point.key)}
          {@const annHeight = Math.max(4, Math.round((point.announcements / maxTrendValue) * 72))}
          {@const readHeight = Math.max(4, Math.round((point.reads / maxTrendValue) * 72))}
          <div class="flex min-w-0 flex-1 flex-col items-center gap-1">
            <div class="flex w-full items-end justify-center gap-1 h-20">
              <div
                class="w-2.5 rounded-t bg-primary transition-colors"
                style="height: {point.announcements > 0 ? annHeight : 3}px; opacity: {point.announcements > 0 ? 1 : 0.25}"
                title="{point.label}: ประกาศ {point.announcements} รายการ"
              ></div>
              <div
                class="w-2.5 rounded-t bg-emerald-500 transition-colors"
                style="height: {point.reads > 0 ? readHeight : 3}px; opacity: {point.reads > 0 ? 1 : 0.25}"
                title="{point.label}: การอ่าน {point.reads} ครั้ง"
              ></div>
            </div>
            <span class="truncate text-[10px] tabular-nums text-muted-foreground">
              {point.label}
            </span>
          </div>
        {/each}
      </div>
    </Card.Content>
  </Card.Root>
</div>
