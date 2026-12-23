import type { Data, Schema } from "./core";

type Snapshot = Record<string, unknown> & { dashboard: Data };

async function load(): Promise<Snapshot> {
  const response = await fetch("./demo.json");
  if (!response.ok) throw new Error("Missing demo snapshot");
  const raw = await response.text();
  const snapshot: Snapshot = JSON.parse(raw);
  const start = Math.max(
    ...snapshot.dashboard.agents.map((a) => a.history.at(-1)!.at),
  );
  const shift = Date.now() / 1000 - start;
  // Keep the relative timeline consistent with the graphs on every visit.
  return JSON.parse(raw, (key, value) =>
    typeof value === "number" && (key === "at" || key.endsWith("_at"))
      ? value + shift
      : value,
  );
}

const state = load();
export async function request(path: string, payload: unknown, method?: string) {
  const routes = await state;
  if (Object.hasOwn(routes, path)) return structuredClone(routes[path]);
  const data = routes.dashboard;
  const [resource, id, action, index] = path.split("/");
  const now = Date.now() / 1000;
  function record(incidentId: string, message: string) {
    const events = routes[
      "incidents/" + incidentId + "/timeline"
    ] as Schema["EventView"][];
    events.push({
      id: String(events.length),
      created_at: now,
      message: message + " by " + data.username,
    });
    return {};
  }
  if (resource === "runbooks") {
    const fields = payload as Schema["Book"];
    if (!id && method === "POST") {
      const book = {
        ...fields,
        created_at: now,
        kind: "custom",
        id: crypto.randomUUID(),
      };
      data.runbooks.push(book);
      return { id: book.id };
    }
    const book = data.runbooks.find((b) => b.id === id);
    if (book && method === "PUT") {
      Object.assign(book, fields);
      return { id };
    }
    if (book && method === "DELETE") {
      data.runbooks = data.runbooks.filter((b) => b !== book);
      return { id };
    }
  }
  if (resource === "incidents") {
    const incident = data.incidents.find((i) => i.id === id);
    if (incident && incident.status !== "resolved") {
      if (action === "acknowledge" && incident.status === "open") {
        incident.status = "acknowledged";
        data.assignees[id] = data.username;
        return record(id, "Acknowledged");
      }
      if (action === "confirm" && incident.status === "acknowledged") {
        incident.status = "confirmed";
        return record(id, "Confirmed");
      }
      if (action === "resolve") {
        incident.status = "resolved";
        incident.resolved_at = now;
        return record(id, "Resolved");
      }
    }
  }
  if (resource === "recommendations") {
    const run = data.investigations.find((r) => r.id === id);
    if (run?.report) {
      if (action === "approve") {
        run.approved_at = now;
        return record(run.incident_id, "Plan approved");
      }
      if (action === "steps" && run.report.steps[Number(index)] !== undefined) {
        const done = (payload as { done: boolean }).done;
        const completed = new Set(run.report.completed_steps);
        if (done) completed.add(Number(index));
        else completed.delete(Number(index));
        run.report.completed_steps = [...completed];
        return record(
          run.incident_id,
          (done ? "Completed" : "Reopened") +
            " step " +
            (Number(index) + 1) +
            " of " +
            id,
        );
      }
    }
  }
  throw new Error("Unsupported demo action");
}
