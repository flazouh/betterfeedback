import type { NotificationAdapter, NotificationRequest, NotificationResult } from "@betterfeedback/core";

export type BetterFeedbackResendAdapter = {
  provider: "resend";
  optional: true;
};

export const betterFeedbackResend: BetterFeedbackResendAdapter = {
  provider: "resend",
  optional: true
};

export type ResendFetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

export type ResendNotificationAdapterOptions = {
  apiKey?: string | null;
  from: string;
  endpoint?: string;
  fetch?: ResendFetch;
  subjectPrefix?: string;
};

const subjectFor = (input: NotificationRequest, prefix: string): string => {
  const base =
    input.event === "feedback.created"
      ? `New feedback: ${input.feedback.title}`
      : input.event === "comment.created"
      ? `New comment: ${input.feedback.title}`
      : input.event === "feedback.status_changed"
      ? `Feedback status updated: ${input.feedback.title}`
      : `Feedback merged: ${input.feedback.title}`;

  return prefix ? `${prefix} ${base}` : base;
};

const textFor = (input: NotificationRequest): string =>
  [
    `Event: ${input.event}`,
    `Board: ${input.board.name}`,
    `Feedback: ${input.feedback.title}`,
    input.comment ? `Comment: ${input.comment.body}` : null
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");

export const createResendNotificationAdapter = (
  options: ResendNotificationAdapterOptions
): NotificationAdapter => ({
  async send(input): Promise<NotificationResult> {
    if (!options.apiKey) {
      return { skipped: true, reason: "missing-api-key" };
    }

    const recipients = [...new Set(input.recipients.map((recipient) => recipient.email).filter(Boolean))];

    if (recipients.length === 0) {
      return { skipped: true, reason: "no-recipients" };
    }

    const fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);
    const response = await fetcher(options.endpoint ?? "https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${options.apiKey}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        from: options.from,
        to: recipients,
        subject: subjectFor(input, options.subjectPrefix ?? ""),
        text: textFor(input)
      })
    });

    if (!response.ok) {
      return { skipped: true, reason: `resend-${response.status}` };
    }

    const body = (await response.json().catch(() => ({}))) as { id?: unknown };

    return typeof body.id === "string" ? { id: body.id } : {};
  }
});
