import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/shared/auth/session";
import * as mailboxService from "@/modules/crm/services/mailboxService";
import { ContactMessageNotFoundError } from "@/modules/crm/constants/errors";
import MailboxShell from "@/modules/crm/components/admin/mailbox/MailboxShell";
import ThreadView from "@/modules/crm/components/admin/mailbox/ThreadView";
import { parseFolderParam } from "@/modules/crm/utils/folderParam";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Conversation · Admin" };

interface PageProps {
  params: { id: string };
  searchParams: { folder?: string | string[] };
}

export default async function AdminMessageThreadPage({ params: { id }, searchParams }: PageProps) {
  await requireRole("admin");
  const folder = parseFolderParam(searchParams.folder);

  const thread = await mailboxService.getThread(id).catch((error: unknown) => {
    if (error instanceof ContactMessageNotFoundError) return null;
    throw error;
  });
  if (!thread) notFound();

  const [threads, counts] = await Promise.all([
    mailboxService.listFolder(folder),
    mailboxService.getFolderCounts(),
  ]);

  return (
    <MailboxShell folder={folder} counts={counts} threads={threads} selectedId={id}>
      <ThreadView thread={thread} folder={folder} />
    </MailboxShell>
  );
}
