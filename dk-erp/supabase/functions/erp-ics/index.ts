// Agenda do ERP em formato iCalendar (.ics) para assinar no Google Calendar, Outlook ou iPhone.
// Acesso pelo token secreto da pessoa (?t=...). Só traz o que é dela: compromissos em que foi convidada,
// tarefas, OTs e preventivas sob sua responsabilidade, e as próprias ausências aprovadas.
import { createClient } from "npm:@supabase/supabase-js@2";

const esc = (s: unknown) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => { const out: string[] = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = " " + s.slice(74); } out.push(s); return out.join("\r\n"); };
const dt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const d8 = (d: string) => d.replace(/-/g, "");
const next = (d: string) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10).replace(/-/g, ""); };

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get("t") || "";
  if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response("not found", { status: 404 });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: tk } = await sb.from("erp_calendar_tokens").select("member_id,company_id").eq("token", token).maybeSingle();
  if (!tk) return new Response("not found", { status: 404 });
  const { data: m } = await sb.from("erp_members").select("id,status").eq("id", tk.member_id).maybeSingle();
  if (!m || m.status !== "active") return new Response("not found", { status: 404 });
  const since = new Date(Date.now() - 60 * 864e5).toISOString();
  const [ev, tasks, wos, plans, leave] = await Promise.all([
    sb.from("erp_events").select("id,title,kind,starts_at,ends_at,location,description").eq("company_id", tk.company_id).contains("attendees", [tk.member_id]).gte("starts_at", since).limit(500),
    sb.from("erp_tasks").select("id,title,due_date,status,priority").eq("assignee_member_id", tk.member_id).not("due_date", "is", null).not("status", "in", "(done,cancelled)").limit(500),
    sb.from("erp_work_orders").select("id,number,title,due_date,status").eq("assignee_member_id", tk.member_id).not("due_date", "is", null).not("status", "in", "(done,cancelled)").limit(500),
    sb.from("erp_pm_plans").select("id,title,next_due").eq("assignee_member_id", tk.member_id).eq("active", true).limit(200),
    sb.from("erp_leave_requests").select("id,kind,start_date,end_date").eq("member_id", tk.member_id).eq("status", "approved").limit(200),
  ]);
  const stamp = dt(new Date().toISOString());
  const L: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DK INDUSTRIAL 4.0//ERP//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:DK INDUSTRIAL 4.0", "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT1H"];
  const allDay = (uid: string, d: string, end: string | null, sum: string, desc = "") => L.push("BEGIN:VEVENT", `UID:${uid}@dk-erp`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d8(d)}`, `DTEND;VALUE=DATE:${next(end || d)}`, `SUMMARY:${esc(sum)}`, ...(desc ? [`DESCRIPTION:${esc(desc)}`] : []), "END:VEVENT");
  for (const e of ev.data || []) {
    const end = e.ends_at || new Date(new Date(e.starts_at).getTime() + 3600_000).toISOString();
    L.push("BEGIN:VEVENT", `UID:ev-${e.id}@dk-erp`, `DTSTAMP:${stamp}`, `DTSTART:${dt(e.starts_at)}`, `DTEND:${dt(end)}`, `SUMMARY:${esc(e.title)}`, ...(e.location ? [`LOCATION:${esc(e.location)}`] : []), ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []), "END:VEVENT");
  }
  for (const t of tasks.data || []) allDay(`task-${t.id}`, t.due_date, null, `☐ ${t.title}`, `Tarea · ${t.priority}`);
  for (const w of wos.data || []) allDay(`wo-${w.id}`, w.due_date, null, `🔧 ${w.number} · ${w.title}`);
  for (const p of plans.data || []) allDay(`pm-${p.id}`, p.next_due, null, `🛠 ${p.title}`, "Preventivo");
  for (const l of leave.data || []) allDay(`lv-${l.id}`, l.start_date, l.end_date, `🌴 ${l.kind === "vacation" ? "Vacaciones" : "Ausencia"}`);
  L.push("END:VCALENDAR");
  return new Response(L.map(fold).join("\r\n") + "\r\n", { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=300" } });
});
