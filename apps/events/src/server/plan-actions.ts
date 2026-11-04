"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { localize, toLang } from "@/lib/i18n";
import { createPlan, PLAN_MAX } from "./data/plans";

const ids = z.array(z.uuid()).min(1).max(PLAN_MAX);

export async function createPlanAction(form: FormData) {
  const lang = toLang(form.get("lang"));
  const parsed = ids.safeParse(form.getAll("eventId").map(String));
  if (!parsed.success) redirect(`${localize("/vistad", lang)}?plan=villa`);
  const id = await createPlan(parsed.data, String(form.get("title") ?? ""));
  redirect(id ? `${localize(`/vid-forum/${id}`, lang)}?nytt=1` : `${localize("/vistad", lang)}?plan=villa`);
}
