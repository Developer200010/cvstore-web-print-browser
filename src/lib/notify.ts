import { getSql } from "./pg";

/**
 * Notification queue.
 *
 * Every customer-facing message is written to the `notifications` table first,
 * then delivered by the configured email transport. Email delivery is kept
 * non-fatal so a provider outage cannot roll back an order or proof action.
 */
export async function notify(input: {
  userId: number | null;
  orderId?: number | null;
  subject: string;
  body: string;
}): Promise<void> {
  await getSql()`INSERT INTO notifications (user_id, order_id, subject, body)
    VALUES (${input.userId}, ${input.orderId ?? null}, ${input.subject}, ${input.body})`;

  if (!input.userId) {
    console.warn("[notify] No recipient user was supplied; email was not sent.");
    return;
  }

  const recipient = (await getSql()`SELECT email FROM users WHERE id = ${input.userId} LIMIT 1`)[0] as
    | { email: string }
    | undefined;

  if (!recipient?.email) {
    console.warn(`[notify] No email address found for user ${input.userId}.`);
    return;
  }

  await deliver(recipient.email, input.subject, input.body);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/** Send through Resend's HTTP API; keep provider failures non-fatal. */
async function deliver(to: string, subject: string, body: string): Promise<void> {
  if (process.env.NODE_ENV === "test") return;

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  const replyTo = process.env.RESEND_REPLY_TO_EMAIL?.trim();

  if (!apiKey || !from) {
    console.warn("[notify] Email not sent: configure RESEND_API_KEY and RESEND_FROM_EMAIL.");
    return;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text: body,
        html: `<div style="font-family:Arial,sans-serif;line-height:1.5;white-space:pre-line">${escapeHtml(body)}</div>`,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`[notify] Resend rejected email (${response.status}): ${detail}`);
      return;
    }

    const result = (await response.json().catch(() => null)) as { id?: string } | null;
    console.log(`[notify] Email sent to ${to}: ${subject}${result?.id ? ` (${result.id})` : ""}`);
  } catch (error) {
    console.error("[notify] Email delivery failed:", error);
  }
}

export type NotificationRow = {
  id: number;
  subject: string;
  body: string;
  created_at: string;
  read_at: string | null;
  order_number: string | null;
};

export async function listNotifications(userId: number, limit = 20): Promise<NotificationRow[]> {
  return await getSql()`SELECT n.id, n.subject, n.body, n.created_at, n.read_at, o.order_number
    FROM notifications n LEFT JOIN orders o ON o.id = n.order_id
    WHERE n.user_id = ${userId} ORDER BY n.id DESC LIMIT ${limit}` as NotificationRow[];
}

export async function markNotificationsRead(userId: number): Promise<void> {
  await getSql()`UPDATE notifications SET read_at = now() WHERE user_id = ${userId} AND read_at IS NULL`;
}
