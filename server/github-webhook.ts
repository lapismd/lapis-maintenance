import { createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import { repositoryNames } from "./store";
import { HttpError, json } from "./http";
import { SyncSchedule } from "./sync-schedule";

export const webhookEvents = [
  "push",
  "pull_request",
  "pull_request_review",
  "issues",
  "issue_comment",
  "workflow_run",
  "check_run",
  "check_suite",
  "status",
  "deployment_status",
  "release",
  "create",
  "delete",
  "repository",
];
const events = new Set(webhookEvents);
/** Verify the exact bytes, persist an invalidation, acknowledge without provider IO. */
export async function githubWebhook(
  request: IncomingMessage,
  response: ServerResponse,
  db: DatabaseSync,
  secret?: string,
) {
  if (!secret) throw new HttpError(503, "GitHub webhooks are not configured.");
  const signature = request.headers["x-hub-signature-256"];
  const delivery = request.headers["x-github-delivery"];
  const event = request.headers["x-github-event"];
  if (
    typeof signature !== "string" ||
    !/^sha256=[a-f0-9]{64}$/.test(signature) ||
    typeof delivery !== "string" ||
    !/^[a-zA-Z0-9-]{1,80}$/.test(delivery) ||
    typeof event !== "string"
  )
    throw new HttpError(400, "Invalid webhook headers.");
  if (!request.headers["content-type"]?.startsWith("application/json"))
    throw new HttpError(415, "JSON is required.");
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > 2 * 1024 * 1024)
      throw new HttpError(413, "Webhook payload is too large.");
    chunks.push(buffer);
  }
  const raw = Buffer.concat(chunks);
  const expected = createHmac("sha256", secret).update(raw).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex")))
    throw new HttpError(401, "Invalid webhook signature.");
  let payload;
  try {
    payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  } catch {
    throw new HttpError(400, "Invalid webhook JSON.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    throw new HttpError(400, "Invalid webhook payload.");
  const repository = payload.repository?.full_name;
  const tracked =
    typeof repository === "string" && repositoryNames(db).includes(repository);
  const relevant = events.has(event) && tracked;
  if (event !== "ping" && !relevant) {
    json(response, 202, { accepted: true, ignored: true });
    return;
  }
  const accepted = new SyncSchedule(db).receive(
    delivery,
    event,
    relevant ? repository : undefined,
  );
  json(response, 202, { accepted: true, duplicate: !accepted });
}
