<script lang="ts">
  import * as Card from "$lib/components/ui/card";
</script>

<div
  class="flex flex-col gap-4"
  aria-busy="true"
  aria-label="กำลังโหลดรายการประกาศ"
>
  {#each Array(3) as _, i (i)}
    <Card.Root class="animate-pulse">
      <Card.Header>
        <div class="mb-2 flex items-center gap-2">
          <div class="h-5 w-16 rounded-full bg-muted"></div>
          <div class="h-5 w-20 rounded-full bg-muted"></div>
        </div>
        <div class="h-5 w-2/3 rounded bg-muted"></div>
        <div class="mt-2 h-3.5 w-40 rounded bg-muted"></div>
      </Card.Header>
      <Card.Content>
        <div class="space-y-2">
          <div class="h-3.5 w-full rounded bg-muted"></div>
          <div class="h-3.5 w-5/6 rounded bg-muted"></div>
        </div>
        <div class="mt-4 h-3 w-52 rounded bg-muted"></div>
      </Card.Content>
      <Card.Footer class="justify-between gap-3">
        <div class="h-8 w-48 rounded bg-muted"></div>
        <div class="flex gap-2">
          <div class="h-11 w-24 rounded-md bg-muted"></div>
          <div class="h-11 w-28 rounded-md bg-muted"></div>
        </div>
      </Card.Footer>
    </Card.Root>
  {/each}
</div>
