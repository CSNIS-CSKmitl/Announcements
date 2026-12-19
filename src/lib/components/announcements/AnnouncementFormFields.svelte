<script lang="ts">
  import * as Field from "#lib/components/ui/field";
  import * as Select from "#lib/components/ui/select";
  import { Input } from "#lib/components/ui/input";
  import { Textarea } from "#lib/components/ui/textarea";
  import { sites, priorityLabels } from "#lib/types";

  let {
    title = $bindable(""),
    body = $bindable(""),
    priority = $bindable("info"),
    all = $bindable(true),
    selected = $bindable<string[]>([]),
    start = $bindable(""),
    end = $bindable(""),
    linkLabel = $bindable(""),
    linkUrl = $bindable(""),
    sourceUrl = $bindable(""),
    errors = {},
  }: {
    title?: string;
    body?: string;
    priority?: string;
    all?: boolean;
    selected?: string[];
    start?: string;
    end?: string;
    linkLabel?: string;
    linkUrl?: string;
    sourceUrl?: string;
    errors?: Record<string, string>;
  } = $props();
</script>

<Field.FieldGroup>
  <Field.Field data-invalid={!!errors.title}
    ><Field.FieldLabel for="title">หัวข้อประกาศ</Field.FieldLabel><Input
      id="title"
      name="title"
      bind:value={title}
      maxlength={180}
      required
      aria-invalid={!!errors.title}
      placeholder="เช่น ขอความช่วยเหลือสำหรับนักศึกษาที่ได้รับผลกระทบจากน้ำท่วม"
    />{#if errors.title}<Field.FieldError>{errors.title}</Field.FieldError
      >{/if}</Field.Field
  >
  <Field.Field data-invalid={!!errors.body}
    ><Field.FieldLabel for="body">ข้อความประกาศ</Field.FieldLabel><Textarea
      id="body"
      name="body"
      bind:value={body}
      class="min-h-36"
      maxlength={6000}
      required
      aria-invalid={!!errors.body}
      placeholder="รายละเอียดและสิ่งที่ผู้เข้าชมต้องทราบ"
    />{#if errors.body}<Field.FieldError>{errors.body}</Field.FieldError
      >{/if}</Field.Field
  >
  <Field.Field data-invalid={!!errors.priority}
    ><Field.FieldLabel for="priority">ระดับความสำคัญ</Field.FieldLabel
    ><Select.Root type="single" bind:value={priority}
      ><Select.Trigger
        id="priority"
        class="w-full"
        aria-invalid={!!errors.priority}
        >{priorityLabels[priority as keyof typeof priorityLabels] ||
          "เลือกระดับ"}</Select.Trigger
      ><Select.Content
        ><Select.Group
          >{#each Object.entries(priorityLabels) as [value, label]}<Select.Item
              {value}>{label}</Select.Item
            >{/each}</Select.Group
        ></Select.Content
      ></Select.Root
    >{#if errors.priority}<Field.FieldError
        >{errors.priority}</Field.FieldError
      >{/if}</Field.Field
  >
  <Field.FieldSet
    ><Field.FieldLegend>ปลายทางประกาศ</Field.FieldLegend><Field.Field
      orientation="horizontal"
      ><input
        id="all-sites"
        type="checkbox"
        bind:checked={all}
        class="size-4 accent-primary"
      /><Field.FieldLabel for="all-sites"
        >ทุกเว็บและ Android</Field.FieldLabel
      ></Field.Field
    >{#each sites as site}<Field.Field
        orientation="horizontal"
        data-disabled={all}
        ><input
          id={`target-${site.id}`}
          type="checkbox"
          bind:group={selected}
          value={site.id}
          disabled={all}
          class="size-4 accent-primary"
        /><Field.FieldLabel for={`target-${site.id}`}
          >{site.name}</Field.FieldLabel
        ></Field.Field
      >{/each}{#if errors.targets}<Field.FieldError
        >{errors.targets}</Field.FieldError
      >{/if}</Field.FieldSet
  >
  <Field.FieldSet
    ><Field.FieldLegend>ช่วงเวลาแสดงผล</Field.FieldLegend
    ><Field.FieldDescription
      >เวลาประเทศไทย (UTC+7)
      เว้นว่างเพื่อเริ่มทันทีหรือไม่กำหนดวันหมดอายุ</Field.FieldDescription
    ><Field.Field
      ><Field.FieldLabel for="start">เริ่มแสดง</Field.FieldLabel><Input
        id="start"
        name="start_at"
        type="datetime-local"
        bind:value={start}
        aria-invalid={!!errors.start_at}
      />{#if errors.start_at}<Field.FieldError
          >{errors.start_at}</Field.FieldError
        >{/if}</Field.Field
    ><Field.Field
      ><Field.FieldLabel for="end">หมดอายุ</Field.FieldLabel><Input
        id="end"
        name="end_at"
        type="datetime-local"
        bind:value={end}
        aria-invalid={!!errors.end_at}
      />{#if errors.end_at}<Field.FieldError
          >{errors.end_at}</Field.FieldError
        >{/if}</Field.Field
    ></Field.FieldSet
  >
  <Field.FieldSet
    ><Field.FieldLegend>ลิงก์เพิ่มเติม</Field.FieldLegend><Field.Field
      ><Field.FieldLabel for="link-label">ชื่อปุ่มลิงก์</Field.FieldLabel
      ><Input
        id="link-label"
        name="link_label"
        bind:value={linkLabel}
        maxlength={80}
        placeholder="เช่น ไปที่ SOS KMITL"
        aria-invalid={!!errors.link_label}
      />{#if errors.link_label}<Field.FieldError
          >{errors.link_label}</Field.FieldError
        >{/if}</Field.Field
    ><Field.Field
      ><Field.FieldLabel for="link-url">ลิงก์หลัก</Field.FieldLabel><Input
        id="link-url"
        name="link_url"
        type="url"
        bind:value={linkUrl}
        placeholder="https://"
        aria-invalid={!!errors.link_url}
      />{#if errors.link_url}<Field.FieldError
          >{errors.link_url}</Field.FieldError
        >{/if}</Field.Field
    ><Field.Field
      ><Field.FieldLabel for="source-url">ลิงก์อ้างอิง</Field.FieldLabel><Input
        id="source-url"
        name="source_url"
        type="url"
        bind:value={sourceUrl}
        placeholder="https://"
        aria-invalid={!!errors.source_url}
      />{#if errors.source_url}<Field.FieldError
          >{errors.source_url}</Field.FieldError
        >{/if}</Field.Field
    ></Field.FieldSet
  >
</Field.FieldGroup>
