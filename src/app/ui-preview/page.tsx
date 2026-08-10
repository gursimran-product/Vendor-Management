"use client";

// Temporary verification harness for T-0.9 — exercises every primitive
// under both themes side by side, identical markup per panel. No
// browser tool is available this session to drive a real snapshot
// test, so this plus `curl`-based structural checks (documented in
// PROGRESS.md) is how "renders correctly under both themes" was
// verified. Superseded by the real vendor/buyer shells in T-0.10, or
// promoted to a proper Storybook setup later — ARCHITECTURE.md §19.3
// names Storybook as the long-term plan, not built here to avoid
// standing up a whole extra toolchain for one task.

import { useState } from "react";
import {
  Button,
  Field,
  Input,
  Textarea,
  Select,
  Checkbox,
  Toggle,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  StatusChip,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
  Modal,
  ModalTrigger,
  ModalContent,
  ModalClose,
  FileDrop,
  ProgressBar,
  Avatar,
  EmptyState,
  Skeleton,
  Banner,
  Tooltip,
  TooltipProvider,
} from "@/ui/primitives";
import type { StatusValue } from "@/ui/status-tone";

const SAMPLE_STATUSES: { status: StatusValue; label: string }[] = [
  { status: "verified", label: "Verified" },
  { status: "in_progress", label: "In progress" },
  { status: "awaiting_reupload", label: "Needs re-upload" },
  { status: "skipped", label: "Skipped" },
];

function Gallery({ theme, label }: { theme: "industry" | "editorial"; label: string }) {
  const [checked, setChecked] = useState(false);
  const [toggled, setToggled] = useState(true);

  return (
    <div
      data-theme={theme}
      className="flex flex-col gap-6 rounded-[var(--radius)] border border-[var(--hairline)] bg-[var(--bg)] p-6"
    >
      <p className="text-2xl font-semibold text-[var(--text)] font-[var(--font-display)]">{label}</p>

      <Banner tone="info">This page updates live — no need to check in.</Banner>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button disabled>Disabled</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {SAMPLE_STATUSES.map((s) => (
          <StatusChip key={s.status} status={s.status} label={s.label} />
        ))}
      </div>

      <Field label="Company name" htmlFor={`${theme}-name`} description="As it appears on your GST certificate">
        <Input id={`${theme}-name`} placeholder="Meridian Apparel Works" />
      </Field>

      <Field label="About" htmlFor={`${theme}-about`} error="Enter at least 20 characters">
        <Textarea id={`${theme}-about`} rows={2} aria-invalid />
      </Field>

      <Field label="Category" htmlFor={`${theme}-category`}>
        <Select
          id={`${theme}-category`}
          placeholder="Select a category"
          options={[
            { value: "full_package", label: "Full-package manufacturer" },
            { value: "cmt_jobwork", label: "CMT / job-work unit" },
          ]}
        />
      </Field>

      <div className="flex items-center gap-3">
        <Checkbox checked={checked} onCheckedChange={(v) => setChecked(v === true)} id={`${theme}-check`} />
        <label htmlFor={`${theme}-check`} className="text-sm text-[var(--text)]">
          I agree
        </label>
        <Toggle checked={toggled} onCheckedChange={setToggled} id={`${theme}-toggle`} aria-label="Notifications" />
      </div>

      <Tabs defaultValue="one">
        <TabsList>
          <TabsTrigger value="one">Overview</TabsTrigger>
          <TabsTrigger value="two">Documents</TabsTrigger>
        </TabsList>
        <TabsContent value="one">Overview content.</TabsContent>
        <TabsContent value="two">Documents content.</TabsContent>
      </Tabs>

      <Table>
        <TableHead>
          <TableRow>
            <TableHeaderCell>Document</TableHeaderCell>
            <TableHeaderCell>Status</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell>GST certificate</TableCell>
            <TableCell>
              <StatusChip status="verified" label="Verified" />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <ProgressBar value={5} max={7} label="5 of 7 checks complete" />

      <div className="flex items-center gap-3">
        <Avatar name="Rakesh Iyer" />
        <TooltipProvider>
          <Tooltip content="Managing Director">
            <span tabIndex={0} className="text-sm underline decoration-dotted">
              Role tooltip
            </span>
          </Tooltip>
        </TooltipProvider>
      </div>

      <FileDrop label="Drop your GST certificate here" hint="PDF or image, up to 10MB" onFiles={() => {}} />

      <EmptyState title="No documents yet" description="Upload your first statutory document to get started." />

      <Skeleton className="h-6 w-40" />

      <Modal>
        <ModalTrigger asChild>
          <Button variant="secondary">Open modal</Button>
        </ModalTrigger>
        <ModalContent title="Confirm action" description="This is a themed modal.">
          <ModalClose asChild>
            <Button variant="primary">Close</Button>
          </ModalClose>
        </ModalContent>
      </Modal>
    </div>
  );
}

export default function UiPreview() {
  return (
    <main className="flex flex-col gap-6 p-6 lg:flex-row">
      <Gallery theme="industry" label="Industry" />
      <Gallery theme="editorial" label="Editorial" />
    </main>
  );
}
