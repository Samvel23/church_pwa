"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import type { ProgramActionState } from "../types/program";
import { sendAnnouncementPush } from "./push";
import { requireApprovedUser } from "./auth";
import { assertSameOrigin } from "./security";
import { can, type PermissionAction } from "./permissions";
import {
  assignProgramItem,
  createAnnouncement,
  createProgramItem,
  deleteAnnouncement,
  deleteProgramItem,
  updateAnnouncement,
  updateProgramItem,
} from "./program";

const PERMISSION_DENIED = "ERR_PERMISSION_DENIED";
const INVALID_ANNOUNCEMENT = "ERR_INVALID_ANNOUNCEMENT";
const ANNOUNCEMENT_POSTED = "OK_ANNOUNCEMENT_POSTED";
const ANNOUNCEMENT_PUSH_FAILED = "OK_ANNOUNCEMENT_PUSH_FAILED";
const ANNOUNCEMENT_UPDATE_FAILED = "ERR_ANNOUNCEMENT_UPDATE_FAILED";
const ANNOUNCEMENT_UPDATED = "OK_ANNOUNCEMENT_UPDATED";
const ANNOUNCEMENT_DELETE_FAILED = "ERR_ANNOUNCEMENT_DELETE_FAILED";
const ANNOUNCEMENT_DELETED = "OK_ANNOUNCEMENT_DELETED";
const INVALID_SCHEDULE = "ERR_INVALID_SCHEDULE";
const SCHEDULE_CREATED = "OK_SCHEDULE_CREATED";
const SCHEDULE_UPDATED = "OK_SCHEDULE_UPDATED";
const INVALID_ASSIGNEE = "ERR_INVALID_ASSIGNEE";
const ASSIGNMENT_UPDATED = "OK_ASSIGNMENT_UPDATED";
const SCHEDULE_DELETE_FAILED = "ERR_SCHEDULE_DELETE_FAILED";
const SCHEDULE_DELETED = "OK_SCHEDULE_DELETED";

const getFormValue = (formData: FormData, key: string): string | null => {
  const value = formData.get(key);
  return typeof value === "string" ? value : null;
};

const authorizeMutation = async (
  permission: PermissionAction,
): Promise<boolean> => {
  assertSameOrigin(await headers());
  const actor = await requireApprovedUser();
  return can(actor, permission);
};

export const createAnnouncementAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  if (!(await authorizeMutation("manage-announcements"))) {
    return { message: PERMISSION_DENIED };
  }
  const input = {
    title: getFormValue(formData, "title"),
    body: getFormValue(formData, "body"),
    priority: getFormValue(formData, "priority"),
  };
  const created = await createAnnouncement(input);
  if (!created) {
    return { message: INVALID_ANNOUNCEMENT };
  }

  revalidatePath("/");
  const title = input.title;
  const body = input.body;
  if (typeof title !== "string" || typeof body !== "string") {
    return { message: ANNOUNCEMENT_POSTED };
  }

  try {
    await sendAnnouncementPush({ title: title.trim(), body: body.trim() });
    return { message: ANNOUNCEMENT_POSTED };
  } catch {
    console.error("Announcement was posted, but push delivery failed.");
    return { message: ANNOUNCEMENT_PUSH_FAILED };
  }
};

export const updateAnnouncementAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  if (!(await authorizeMutation("manage-announcements"))) {
    return { message: PERMISSION_DENIED };
  }
  const updated = await updateAnnouncement({
    announcementId: getFormValue(formData, "announcementId"),
    title: getFormValue(formData, "title"),
    body: getFormValue(formData, "body"),
    priority: getFormValue(formData, "priority"),
  });
  if (!updated) {
    return { message: ANNOUNCEMENT_UPDATE_FAILED };
  }

  revalidatePath("/");
  return { message: ANNOUNCEMENT_UPDATED };
};

export const deleteAnnouncementAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  if (!(await authorizeMutation("manage-announcements"))) {
    return { message: PERMISSION_DENIED };
  }
  const deleted = await deleteAnnouncement(
    getFormValue(formData, "announcementId"),
  );
  if (!deleted) {
    return { message: ANNOUNCEMENT_DELETE_FAILED };
  }

  return { message: ANNOUNCEMENT_DELETED };
};

export const createProgramItemAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  if (!(await authorizeMutation("manage-schedule"))) {
    return { message: PERMISSION_DENIED };
  }
  const created = await createProgramItem({
    eventDate: getFormValue(formData, "eventDate"),
    title: getFormValue(formData, "title"),
    ownerId: getFormValue(formData, "ownerId"),
    notes: getFormValue(formData, "notes") ?? "",
  });
  if (!created) {
    return { message: INVALID_SCHEDULE };
  }

  revalidatePath("/");
  return { message: SCHEDULE_CREATED };
};

export const updateProgramItemAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  if (!(await authorizeMutation("manage-schedule"))) {
    return { message: PERMISSION_DENIED };
  }
  const updated = await updateProgramItem({
    itemId: getFormValue(formData, "itemId"),
    eventDate: getFormValue(formData, "eventDate"),
    title: getFormValue(formData, "title"),
    notes: getFormValue(formData, "notes") ?? "",
  });
  if (!updated) {
    return { message: INVALID_SCHEDULE };
  }

  revalidatePath("/");
  return { message: SCHEDULE_UPDATED };
};

export const assignProgramItemAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  if (!(await authorizeMutation("manage-schedule"))) {
    return { message: PERMISSION_DENIED };
  }
  const assigned = await assignProgramItem({
    itemId: getFormValue(formData, "itemId"),
    ownerId: getFormValue(formData, "ownerId"),
  });
  if (!assigned) {
    return { message: INVALID_ASSIGNEE };
  }

  revalidatePath("/");
  return { message: ASSIGNMENT_UPDATED };
};

export const deleteProgramItemAction = async (
  _previousState: ProgramActionState,
  formData: FormData,
): Promise<ProgramActionState> => {
  if (!(await authorizeMutation("manage-schedule"))) {
    return { message: PERMISSION_DENIED };
  }
  const deleted = await deleteProgramItem(getFormValue(formData, "itemId"));
  if (!deleted) {
    return { message: SCHEDULE_DELETE_FAILED };
  }

  return { message: SCHEDULE_DELETED };
};
