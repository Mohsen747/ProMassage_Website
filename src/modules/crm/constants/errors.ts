import { AppError } from "@/shared/errors/appError";

// Typed CRM errors. Their messages are safe to show to an admin (runAction
// passes AppError messages through and hides everything else).

export class CrmError extends AppError {
  constructor(message: string, code: string) {
    super(message, code);
    this.name = "CrmError";
  }
}

export class ContactMessageNotFoundError extends CrmError {
  constructor() {
    super("This message no longer exists.", "CONTACT_MESSAGE_NOT_FOUND");
  }
}

export class EmailNotConfiguredError extends CrmError {
  constructor() {
    super("Email is not configured on this server, so the reply was not sent.", "EMAIL_NOT_CONFIGURED");
  }
}

export class ReplyNotSentError extends CrmError {
  constructor() {
    super("The email provider did not accept the reply. Nothing was sent; please try again.", "REPLY_NOT_SENT");
  }
}
