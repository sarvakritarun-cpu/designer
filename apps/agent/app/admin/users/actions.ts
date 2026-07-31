"use server"

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requireAdminPage } from "@/admin/auth"
import {
  countPersistedAdmins,
  getPersistedUserRole,
} from "@/admin/users-service"
import { isAdminRoleName } from "@/admin/users-query"
import { auth } from "@/lib/auth"

export type AdminActionState = {
  message: string
  status: "idle" | "error" | "success"
}

export const INITIAL_ADMIN_ACTION_STATE: AdminActionState = {
  message: "",
  status: "idle",
}

const roleFormSchema = z.object({
  role: z.string().refine(isAdminRoleName, "Select a valid role."),
  userId: z.string().trim().min(1, "A user is required."),
})

const banFormSchema = z.object({
  action: z.enum(["ban", "unban"]),
  banReason: z
    .string()
    .trim()
    .max(500, "Reason must be 500 characters or less."),
  userId: z.string().trim().min(1, "A user is required."),
})

function formValue(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === "string" ? value : ""
}

function actionError(error: unknown, fallback: string): AdminActionState {
  console.error(fallback, error)
  return {
    message: fallback,
    status: "error",
  }
}

export async function setUserRoleAction(
  _previousState: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const currentAdmin = await requireAdminPage()
  const parsed = roleFormSchema.safeParse({
    role: formValue(formData, "role"),
    userId: formValue(formData, "userId"),
  })
  if (!parsed.success) {
    return {
      message: parsed.error.issues[0]?.message ?? "Invalid role change.",
      status: "error",
    }
  }

  const currentRole = await getPersistedUserRole(parsed.data.userId)
  if (!currentRole) {
    return { message: "User not found.", status: "error" }
  }

  if (
    currentRole === "admin" &&
    parsed.data.role === "user" &&
    (await countPersistedAdmins()) <= 1
  ) {
    return {
      message: "Promote another administrator before removing the final admin.",
      status: "error",
    }
  }

  try {
    await auth.api.setRole({
      body: parsed.data,
      headers: await headers(),
    })
    revalidatePath("/admin/users")
    return {
      message:
        currentAdmin.id === parsed.data.userId && parsed.data.role === "user"
          ? "Your administrator role was removed."
          : "Role updated.",
      status: "success",
    }
  } catch (error) {
    return actionError(error, "Unable to update this role.")
  }
}

export async function setUserBanAction(
  _previousState: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const currentAdmin = await requireAdminPage()
  const parsed = banFormSchema.safeParse({
    action: formValue(formData, "action"),
    banReason: formValue(formData, "banReason"),
    userId: formValue(formData, "userId"),
  })
  if (!parsed.success) {
    return {
      message: parsed.error.issues[0]?.message ?? "Invalid ban request.",
      status: "error",
    }
  }
  if (parsed.data.userId === currentAdmin.id && parsed.data.action === "ban") {
    return { message: "You cannot ban your own account.", status: "error" }
  }

  try {
    const requestHeaders = await headers()
    if (parsed.data.action === "ban") {
      await auth.api.banUser({
        body: {
          userId: parsed.data.userId,
          ...(parsed.data.banReason
            ? { banReason: parsed.data.banReason }
            : {}),
        },
        headers: requestHeaders,
      })
    } else {
      await auth.api.unbanUser({
        body: { userId: parsed.data.userId },
        headers: requestHeaders,
      })
    }
    revalidatePath("/admin/users")
    return {
      message: parsed.data.action === "ban" ? "User banned." : "User unbanned.",
      status: "success",
    }
  } catch (error) {
    return actionError(
      error,
      parsed.data.action === "ban"
        ? "Unable to ban this user."
        : "Unable to unban this user."
    )
  }
}
