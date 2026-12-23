/// <reference types="vite/client" />
import type { components } from "./api";
export const standalone = import.meta.env.MODE === "demo";
export type Schema = components["schemas"];
export type Data = Schema["Dashboard"];
export type Host = Schema["HostView"];
export type Incident = Schema["IncidentView"];
export type Run = Schema["InvestigationView"];
export const limit = { cpu: 90, ram: 90, disk: 95 };
export const keys = ["cpu", "ram", "disk"] as const;
export function offline(a: Host, now = Date.now()) {
  return !a.demo && a.last_heartbeat_at < now / 1000 - 90;
}
export function health(a: Host, items: Incident[]) {
  if (offline(a)) return "Offline";
  if (items.some((i) => i.agent_id === a.id && i.status !== "resolved"))
    return "Degraded";
  return a.history.length ? "Healthy" : "Waiting";
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  payload?: unknown,
  method?: string,
): Promise<T> {
  if (standalone) {
    const { request } = await import("./demo");
    return request(path, payload, method) as Promise<T>;
  }
  const res = await fetch("/api/v1/" + path, {
    method: method ?? (payload === undefined ? "GET" : "POST"),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok)
    throw new ApiError(
      res.status,
      (await res.json().catch(() => null))?.detail ??
        "Request failed. Please try again.",
    );
  return res.json();
}
export function message(e: unknown) {
  return e instanceof ApiError
    ? e.message
    : "Connection lost. Check the API and try again.";
}
