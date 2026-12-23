import { describe, it, expect } from "vitest";
import { findReplyToken, parseMailbox } from "@/modules/crm/utils/inboundAddress";
import { htmlToPlainText, splitQuotedReply } from "@/modules/crm/utils/quotedText";
import { buildThread, sortByLastActivity, summarizeThread } from "@/modules/crm/utils/threadBuilder";
import { parseFolderParam } from "@/modules/crm/utils/folderParam";
import { formatListDate } from "@/modules/crm/utils/mailDate";
import type { ContactMessage } from "@/modules/crm/types/contactMessage";

const TOKEN = "0123456789abcdef0123456789abcdef";

const BASE: ContactMessage = {
  id: "m1",
  name: "Ada Lovelace",
  email: "ada@example.test",
  phone: "514-555-0100",
  message: "Do you offer gift cards?",
  status: "read",
  createdAt: new Date("2026-12-01T10:00:00Z"),
  replyToken: TOKEN,
  starredAt: null,
  trashedAt: null,
  replies: [{ id: "r1", body: "Yes, at the desk.", locale: "en", sentAt: new Date("2026-12-02T10:00:00Z") }],
  inboundReplies: [
    {
      id: "i1",
      fromEmail: "ada@example.test",
      fromName: "Ada",
      subject: "Re:",
      text: "Great, thanks!\n\nOn Tue, ProMassage wrote:\n> Yes, at the desk.",
      receivedAt: new Date("2026-12-03T10:00:00Z"),
    },
  ],
  draft: null,
};

describe("inbound addresses", () => {
  it("parses a From header", () => {
    expect(parseMailbox('"Ada Lovelace" <Ada@Example.test>')).toEqual({ email: "ada@example.test", name: "Ada Lovelace" });
    expect(parseMailbox("ada@example.test")).toEqual({ email: "ada@example.test", name: null });
  });

  it("finds the token only on our receiving domain", () => {
    expect(findReplyToken([`Reply+${TOKEN.toUpperCase()}@Reply.Promassages.ca`], "reply.promassages.ca")).toBe(TOKEN);
    expect(findReplyToken([`reply+${TOKEN}@other.test`], "reply.promassages.ca")).toBeNull();
    expect(findReplyToken(["reply+short@reply.promassages.ca"], "reply.promassages.ca")).toBeNull();
  });
});

describe("quoted text", () => {
  it("separates what the customer wrote from the quoted history", () => {
    expect(splitQuotedReply(BASE.inboundReplies[0].text)).toEqual({
      body: "Great, thanks!",
      quoted: "On Tue, ProMassage wrote:\n> Yes, at the desk.",
    });
    expect(splitQuotedReply("Merci !\n\nLe lun. 22 déc., ProMassage a écrit :\n> Bonjour").body).toBe("Merci !");
  });

  it("keeps a message with no quote whole, including a leading '>'", () => {
    expect(splitQuotedReply("> I think\nthat works")).toEqual({ body: "> I think\nthat works", quoted: "" });
  });

  it("turns HTML into plain text without scripts", () => {
    expect(htmlToPlainText("<div>Hi<br>there</div><style>p{}</style><script>x()</script>")).toBe("Hi\nthere");
  });
});

describe("threads", () => {
  it("orders the original message, sent replies and email replies by time", () => {
    expect(buildThread(BASE).map((entry) => entry.kind)).toEqual(["original", "sent", "received"]);
  });

  it("summarizes from the latest message, without its quoted history", () => {
    const summary = summarizeThread({ ...BASE, status: "new" });
    expect(summary).toMatchObject({ snippet: "Great, thanks!", unread: true, messageCount: 3 });
    expect(summary.lastActivityAt).toEqual(new Date("2026-12-03T10:00:00Z"));
  });

  it("prefixes my own latest reply with 'You:'", () => {
    expect(summarizeThread({ ...BASE, inboundReplies: [] }).snippet).toBe("You: Yes, at the desk.");
  });

  it("skips the empty form message of a thread started by email", () => {
    expect(buildThread({ ...BASE, message: "", replies: [] }).map((entry) => entry.kind)).toEqual(["received"]);
  });

  it("sorts conversations by latest activity", () => {
    const older = summarizeThread({ ...BASE, id: "old", replies: [], inboundReplies: [] });
    const newer = summarizeThread(BASE);
    expect(sortByLastActivity([older, newer]).map((s) => s.id)).toEqual(["m1", "old"]);
  });
});

describe("folder and dates", () => {
  it("defaults unknown folders to Inbox", () => {
    expect(parseFolderParam("starred")).toBe("starred");
    expect(parseFolderParam(["trash", "x"])).toBe("trash");
    expect(parseFolderParam("spam")).toBe("inbox");
    expect(parseFolderParam(undefined)).toBe("inbox");
  });

  it("shows a time for today and a date otherwise (clinic timezone)", () => {
    const now = new Date("2026-12-22T20:00:00Z");
    expect(formatListDate(new Date("2026-12-22T15:30:00Z"), now)).toMatch(/10:30/);
    expect(formatListDate(new Date("2026-12-03T15:30:00Z"), now)).toMatch(/Dec/);
    expect(formatListDate(new Date("2025-12-03T15:30:00Z"), now)).toMatch(/2025/);
  });
});
