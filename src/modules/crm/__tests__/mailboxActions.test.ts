import { describe, it, expect, vi, beforeEach } from "vitest";

// Mailbox actions: admin-only, validated, and they refresh the layout so the
// sidebar badge follows read/unread changes.

vi.mock("@/modules/crm/repositories/contactMessageRepository", () => ({
  findContactMessageById: vi.fn(),
  updateContactMessageStatus: vi.fn(),
}));
vi.mock("@/modules/crm/repositories/mailboxRepository", () => ({
  markRead: vi.fn(),
  setStarred: vi.fn(),
  setTrashed: vi.fn(),
  deleteTrashed: vi.fn(),
  upsertDraft: vi.fn(),
  deleteDraft: vi.fn(),
}));
vi.mock("@/shared/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import * as contactMessageRepository from "@/modules/crm/repositories/contactMessageRepository";
import * as mailboxRepository from "@/modules/crm/repositories/mailboxRepository";
import { requireRole } from "@/shared/auth/session";
import { revalidatePath } from "next/cache";
import type { SessionUser } from "@/shared/auth/types";
import {
  deleteThreadForeverAction,
  markThreadReadAction,
  saveDraftAction,
  setThreadStarredAction,
  setThreadTrashedAction,
  setThreadUnreadAction,
} from "@/modules/crm/server/actions/mailboxActions";

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireRole).mockResolvedValue({ id: "admin_1", role: "admin" } as SessionUser);
  vi.mocked(mailboxRepository.deleteTrashed).mockResolvedValue(1);
});

describe("mailbox actions", () => {
  it("marks a conversation read and refreshes the badge", async () => {
    expect(await markThreadReadAction("m1")).toEqual({ ok: true, data: null });
    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(mailboxRepository.markRead).toHaveBeenCalledWith("m1");
    expect(revalidatePath).toHaveBeenCalledWith("/admin/messages", "layout");
  });

  it("marks a conversation unread through the shared status column", async () => {
    await setThreadUnreadAction({ messageId: "m1", value: true });
    expect(contactMessageRepository.updateContactMessageStatus).toHaveBeenCalledWith("m1", "new");
  });

  it("stars, trashes and restores", async () => {
    await setThreadStarredAction({ messageId: "m1", value: true });
    await setThreadTrashedAction({ messageId: "m1", value: true });
    await setThreadTrashedAction({ messageId: "m1", value: false });
    expect(mailboxRepository.setStarred).toHaveBeenCalledWith("m1", true);
    expect(mailboxRepository.setTrashed).toHaveBeenNthCalledWith(1, "m1", true);
    expect(mailboxRepository.setTrashed).toHaveBeenNthCalledWith(2, "m1", false);
  });

  it("deletes forever only from the trash", async () => {
    vi.mocked(mailboxRepository.deleteTrashed).mockResolvedValue(0);
    expect(await deleteThreadForeverAction("m1")).toMatchObject({ ok: false, code: "CONTACT_MESSAGE_NOT_FOUND" });
  });

  it("saves a draft, and an empty draft discards it", async () => {
    await saveDraftAction({ messageId: "m1", body: "Hello", locale: "fa" });
    await saveDraftAction({ messageId: "m1", body: "  ", locale: "en" });
    expect(mailboxRepository.upsertDraft).toHaveBeenCalledWith("m1", "Hello", "fa");
    expect(mailboxRepository.deleteDraft).toHaveBeenCalledWith("m1");
  });

  it("rejects bad input and non-admins", async () => {
    expect(await setThreadStarredAction({ messageId: "m1", value: "yes" })).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(await saveDraftAction({ messageId: "m1", body: "x", locale: "de" })).toMatchObject({ code: "VALIDATION_ERROR" });
    vi.mocked(requireRole).mockRejectedValue(new Error("Insufficient permissions"));
    await expect(markThreadReadAction("m1")).rejects.toThrow();
    expect(mailboxRepository.markRead).not.toHaveBeenCalled();
  });
});
