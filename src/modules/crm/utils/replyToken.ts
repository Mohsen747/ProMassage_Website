import { randomBytes } from "node:crypto";

/** 128 random bits as 32 lowercase hex chars (safe in an email local part). */
export function newReplyToken(): string {
  return randomBytes(16).toString("hex");
}
