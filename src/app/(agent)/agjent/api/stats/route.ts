import { getAgent } from "@/lib/agentApp/server";
import { buildAgentStats, isPeriod, listAgentOrders } from "@/lib/agentStats";

// The tablet's "Paneli": the agent's own numbers and every order of the period (only the agent's own).
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { payload, agent } = await getAgent();
  if (!agent) return Response.json({ error: "login" }, { status: 401 });
  const p = new URL(request.url).searchParams.get("periudha");
  const period = isPeriod(p) ? p : "month";
  const [stats, orders] = await Promise.all([buildAgentStats(payload, agent.id, period), listAgentOrders(payload, agent.id, period)]);
  return Response.json({ period, stats, orders, generatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
