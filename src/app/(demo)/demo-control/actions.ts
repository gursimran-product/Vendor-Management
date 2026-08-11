"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/env";
import * as demoControl from "@/server/demo-control";
import { DEMO_AUTH_COOKIE } from "./constants";

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  return aBuf.length === bBuf.length && timingSafeEqual(aBuf, bBuf);
}

export async function authenticate(formData: FormData): Promise<void> {
  const secret = String(formData.get("secret") ?? "");
  if (!safeEqual(secret, serverEnv.DEMO_CONTROL_SECRET)) return;
  const jar = await cookies();
  jar.set(DEMO_AUTH_COOKIE, serverEnv.DEMO_CONTROL_SECRET, { httpOnly: true, sameSite: "lax", path: "/demo-control" });
  revalidatePath("/demo-control");
}

async function requireAuth(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(DEMO_AUTH_COOKIE)?.value;
  if (!token || !safeEqual(token, serverEnv.DEMO_CONTROL_SECRET)) {
    throw new Error("Not authenticated with Demo Control.");
  }
}

export async function approveCase(caseId: string): Promise<void> {
  await requireAuth();
  await demoControl.approveCase(caseId);
  revalidatePath("/demo-control");
}

export async function rejectCase(caseId: string, reason: string): Promise<void> {
  await requireAuth();
  await demoControl.rejectCase(caseId, reason);
  revalidatePath("/demo-control");
}

export async function decideDispute(disputeId: string, outcome: string, reasoning: string): Promise<void> {
  await requireAuth();
  await demoControl.decideDispute(disputeId, outcome as "buyer_favour" | "vendor_favour" | "partial" | "no_action", reasoning);
  revalidatePath("/demo-control");
}
