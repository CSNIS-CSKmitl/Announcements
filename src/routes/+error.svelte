<script lang="ts">
  import { page } from "$app/state";
  import * as Card from "$lib/components/ui/card";
  import { Button } from "$lib/components/ui/button";
  import { Badge } from "$lib/components/ui/badge";
  import { extractErrorInfo } from "$lib/error";
  import {
    AlertTriangle,
    ArrowLeft,
    Home,
    RefreshCw,
    Copy,
    Check,
  } from "@lucide/svelte";

  let status = $derived(page.status || 500);
  let errorInfo = $derived(
    extractErrorInfo(
      page.error,
      status === 404
        ? "ไม่พบหน้าที่คุณต้องการ"
        : status === 403
          ? "บัญชีนี้ไม่มีสิทธิ์เข้าถึงส่วนนี้"
          : "เกิดข้อผิดพลาดในการโหลดหน้า กรุณาลองใหม่อีกครั้ง",
    ),
  );
  let errorCode = $derived(
    errorInfo.code ||
      (status === 404
        ? "NOT_FOUND"
        : status === 403
          ? "FORBIDDEN"
          : status === 401
            ? "UNAUTHORIZED"
            : status >= 500
              ? "INTERNAL_ERROR"
              : "REQUEST_ERROR"),
  );
  let copied = $state(false);

  function goBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
    } else if (typeof window !== "undefined") {
      window.location.href = "/";
    }
  }

  function retry() {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  }

  async function copyRequestId() {
    if (!errorInfo.requestId || typeof navigator === "undefined") return;
    try {
      await navigator.clipboard.writeText(errorInfo.requestId);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      copied = false;
    }
  }
</script>

<div class="mx-auto mt-6 max-w-lg sm:mt-16">
  <Card.Root class="border-border bg-card shadow-sm">
    <Card.Header class="gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div
          class="grid size-11 place-items-center rounded-xl bg-destructive/10 text-destructive"
        >
          <AlertTriangle aria-hidden="true" class="size-5" />
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <Badge variant="destructive" class="font-mono tabular-nums">
            HTTP {status}
          </Badge>
          <Badge variant="outline" class="font-mono">
            {errorCode}
          </Badge>
        </div>
      </div>
      <div class="flex flex-col gap-1">
        <Card.Title class="text-xl">
          {#if status === 404}
            ไม่พบหน้าที่ต้องการ
          {:else if status === 403}
            ไม่มีสิทธิ์เข้าถึง
          {:else if status === 401}
            กรุณาเข้าสู่ระบบ
          {:else}
            ไม่สามารถดำเนินการได้
          {/if}
        </Card.Title>
        <Card.Description class="text-sm leading-relaxed">
          {errorInfo.message}
        </Card.Description>
      </div>
    </Card.Header>

    {#if errorInfo.requestId}
      <Card.Content>
        <div
          class="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs"
        >
          <div class="min-w-0">
            <span class="text-muted-foreground">รหัสอ้างอิงคำขอ:</span>
            <code class="ml-1.5 font-mono text-foreground break-all"
              >{errorInfo.requestId}</code
            >
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onclick={copyRequestId}
            aria-label="คัดลอกรหัสอ้างอิงคำขอ"
          >
            {#if copied}
              <Check aria-hidden="true" class="size-3.5 text-emerald-600" />
            {:else}
              <Copy aria-hidden="true" class="size-3.5" />
            {/if}
          </Button>
        </div>
      </Card.Content>
    {/if}

    <Card.Footer class="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
      <Button href="/" class="min-h-10 flex-1 sm:flex-initial">
        <Home data-icon="inline-start" aria-hidden="true" />
        กลับหน้าแรก
      </Button>
      <Button
        type="button"
        variant="outline"
        onclick={goBack}
        class="min-h-10"
      >
        <ArrowLeft data-icon="inline-start" aria-hidden="true" />
        ย้อนกลับ
      </Button>
      <Button
        type="button"
        variant="ghost"
        onclick={retry}
        class="min-h-10"
      >
        <RefreshCw data-icon="inline-start" aria-hidden="true" />
        ลองใหม่
      </Button>
    </Card.Footer>
  </Card.Root>
</div>
