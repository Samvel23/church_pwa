"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import type { ProgramActionState } from "../types/program";
import { sendAnnouncementPush } from "./push";
import { requireApprovedUser } from "./auth";
import { assertSameOrigin } from "./security";
import {
  assignProgramItem,
  createAnnouncement,
  createProgramItem,
  deleteAnnouncement,
  deleteProgramItem,
  updateProgramItem,
} from "./program";

const authorizeMutation = async (): Promise<void> => {
  assertSameOrigin(await headers());
  await requireApprovedUser();
};

export const createAnnouncementAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  await authorizeMutation();
  const created = await createAnnouncement({
    title: formData.get("title"),
    body: formData.get("body"),
    priority: formData.get("priority"),
  });
  if (!created) {
    return { message: "Check the announcement details and try again." };
  }

  revalidatePath("/");
  const title = formData.get("title");
  const body = formData.get("body");
  if (typeof title !== "string" || typeof body !== "string") {
    return { message: "Announcement posted." };
  }

  try {
    await sendAnnouncementPush({ title: title.trim(), body: body.trim() });
    return { message: "Announcement posted." };
  } catch {
    console.error("Announcement was posted, but push delivery failed.");
    return {
      message: "Announcement posted, but notifications could not be sent.",
    };
  }
};

export const deleteAnnouncementAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  await authorizeMutation();
  const deleted = await deleteAnnouncement(formData.get("announcementId"));
  if (!deleted) {
    return { message: "Announcement could not be deleted." };
  }

  revalidatePath("/");
  return { message: "Announcement deleted." };
};

export const createProgramItemAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  await authorizeMutation();
  const created = await createProgramItem({
    eventDate: formData.get("eventDate"),
    title: formData.get("title"),
    ownerId: formData.get("ownerId"),
    notes: formData.get("notes"),
  });
  if (!created) {
    return { message: "Check the schedule details and try again." };
  }

  revalidatePath("/");
  return { message: "Schedule item created." };
};

export const updateProgramItemAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  await authorizeMutation();
  const updated = await updateProgramItem({
    itemId: formData.get("itemId"),
    eventDate: formData.get("eventDate"),
    title: formData.get("title"),
    notes: formData.get("notes"),
  });
  if (!updated) {
    return { message: "Check the schedule details and try again." };
  }

  revalidatePath("/");
  return { message: "Schedule item updated." };
};

export const assignProgramItemAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  await authorizeMutation();
  const assigned = await assignProgramItem({
    itemId: formData.get("itemId"),
    ownerId: formData.get("ownerId"),
  });
  if (!assigned) {
    return { message: "Choose an approved team member." };
  }

  revalidatePath("/");
  return { message: "Schedule assignment updated." };
};

export const deleteProgramItemAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  await authorizeMutation();
  const deleted = await deleteProgramItem(formData.get("itemId"));
  if (!deleted) {
    return { message: "Schedule item could not be deleted." };
  }

  revalidatePath("/");
  return { message: "Schedule item deleted." };
};
