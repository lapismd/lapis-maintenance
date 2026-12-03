import type { IncomingMessage, ServerResponse } from "node:http";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function json(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(JSON.stringify(body));
}
export async function body(request: IncomingMessage) {
  if (!request.headers["content-type"]?.startsWith("application/json"))
    throw new HttpError(415, "JSON is required.");
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > 65_536) throw new HttpError(413, "The request is too large.");
    chunks.push(buffer);
  }
  try {
    const parsed = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw Error();
    return parsed;
  } catch {
    throw new HttpError(400, "A JSON object is required.");
  }
}
export function cookies(request: IncomingMessage) {
  return new Map(
    (request.headers.cookie ?? "").split(";").map((value) => {
      const i = value.indexOf("=");
      return [value.slice(0, i).trim(), value.slice(i + 1)];
    }),
  );
}
export function cookie(name: string, value: string, age: number) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
}
export function redirect(
  response: ServerResponse,
  location: string,
  values: string[] = [],
) {
  response.writeHead(303, {
    location,
    "cache-control": "no-store",
    "set-cookie": values,
  });
  response.end();
}
