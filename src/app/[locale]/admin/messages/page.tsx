import type { Metadata } from "next";
import { requireRole } from "@/shared/auth/session";
import * as mailboxService from "@/modules/crm/services/mailboxService";
import MailboxShell from "@/modules/crm/components/admin/mailbox/MailboxShell";
import { parseFolderParam } from "@/modules/crm/utils/folderParam";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Messages · Admin" };

interface PageProps {
  searchParams: { folder?: string | string[] };
}

export default async function AdminMessagesPage({ searchParams }: PageProps) {
  await requireRole("admin");
  const folder = parseFolderParam(searchParams.folder);
  const [threads, counts] = await Promise.all([
    mailboxService.listFolder(folder),
    mailboxService.getFolderCounts(),
  ]);

  return <MailboxShell folder={folder} counts={counts} threads={threads} />;
}
