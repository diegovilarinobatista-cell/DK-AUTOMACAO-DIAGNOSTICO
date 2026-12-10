-- ===== DK INDUSTRIAL 4.0 · Fase 2: financeiro, comercial, marketing, RH, compras, estoque, arquivos =====

-- ---------- Estoque (antes de compras e faturas, por causa das referências) ----------
create table public.erp_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  sku text, name text not null, category text, unit text not null default 'un', location text,
  min_stock numeric(14,3) not null default 0,
  stock numeric(14,3) not null default 0,
  avg_cost numeric(14,4) not null default 0,
  sale_price numeric(14,2),
  supplier_id uuid references public.erp_suppliers(id) on delete set null,
  active boolean not null default true,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, sku)
);
create table public.erp_stock_movements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  item_id uuid not null references public.erp_items(id) on delete cascade,
  kind text not null check (kind in ('in','out','adjust')),
  qty numeric(14,3) not null check (qty <> 0),
  unit_cost numeric(14,4),
  reason text, reference text,
  po_id uuid,
  is_demo boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (kind = 'adjust' or qty > 0)
);

-- ---------- Financeiro ----------
create table public.erp_fin_accounts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  name text not null,
  kind text not null default 'bank' check (kind in ('bank','cash','card','other')),
  opening_balance numeric(14,2) not null default 0,
  currency text not null default 'EUR',
  active boolean not null default true,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.erp_invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  direction text not null check (direction in ('sale','purchase')),
  number text,
  client_id uuid references public.erp_clients(id) on delete set null,
  supplier_id uuid references public.erp_suppliers(id) on delete set null,
  issue_date date not null default current_date,
  due_date date,
  status text not null default 'draft' check (status in ('draft','issued','partial','paid','cancelled')),
  subtotal numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  withholding_rate numeric(5,2) not null default 0,
  withholding_total numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  paid_amount numeric(14,2) not null default 0,
  currency text not null default 'EUR',
  quote_id uuid, po_id uuid,
  notes text,
  is_demo boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, direction, number)
);
create table public.erp_invoice_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  invoice_id uuid not null references public.erp_invoices(id) on delete cascade,
  position int not null default 0,
  item_id uuid references public.erp_items(id) on delete set null,
  description text not null,
  qty numeric(14,3) not null default 1,
  unit_price numeric(14,4) not null default 0,
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  vat_rate numeric(5,2) not null default 21,
  line_subtotal numeric(14,2) generated always as (round(qty * unit_price * (1 - discount_pct / 100), 2)) stored,
  line_tax numeric(14,2) generated always as (round(round(qty * unit_price * (1 - discount_pct / 100), 2) * vat_rate / 100, 2)) stored
);
create table public.erp_fin_transactions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  account_id uuid not null references public.erp_fin_accounts(id) on delete restrict,
  date date not null default current_date,
  kind text not null check (kind in ('income','expense')),
  amount numeric(14,2) not null check (amount > 0),
  category text,
  description text,
  invoice_id uuid references public.erp_invoices(id) on delete set null,
  client_id uuid references public.erp_clients(id) on delete set null,
  supplier_id uuid references public.erp_suppliers(id) on delete set null,
  reconciled boolean not null default false,
  is_demo boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- Marketing ----------
create table public.erp_campaigns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  name text not null,
  channel text not null default 'other' check (channel in ('instagram','facebook','linkedin','google','email','event','website','referral','other')),
  status text not null default 'planned' check (status in ('planned','active','finished','cancelled')),
  start_date date, end_date date,
  budget numeric(14,2), spent numeric(14,2),
  goal text, notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Comercial ----------
create table public.erp_opportunities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  title text not null,
  client_id uuid references public.erp_clients(id) on delete set null,
  stage text not null default 'new' check (stage in ('new','contacted','qualified','visit','diagnosis','proposal','negotiation','verbal','won','lost')),
  value numeric(14,2),
  probability int check (probability between 0 and 100),
  expected_close date,
  owner_member_id uuid references public.erp_members(id) on delete set null,
  campaign_id uuid references public.erp_campaigns(id) on delete set null,
  source text,
  lost_reason text,
  notes text,
  closed_at timestamptz,
  is_demo boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.erp_quotes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  number text,
  title text,
  client_id uuid references public.erp_clients(id) on delete set null,
  opportunity_id uuid references public.erp_opportunities(id) on delete set null,
  issue_date date not null default current_date,
  valid_until date,
  status text not null default 'draft' check (status in ('draft','sent','accepted','rejected','expired')),
  subtotal numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  currency text not null default 'EUR',
  terms text, notes text,
  invoice_id uuid references public.erp_invoices(id) on delete set null,
  is_demo boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, number)
);
create table public.erp_quote_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  quote_id uuid not null references public.erp_quotes(id) on delete cascade,
  position int not null default 0,
  item_id uuid references public.erp_items(id) on delete set null,
  description text not null,
  qty numeric(14,3) not null default 1,
  unit_price numeric(14,4) not null default 0,
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  vat_rate numeric(5,2) not null default 21,
  line_subtotal numeric(14,2) generated always as (round(qty * unit_price * (1 - discount_pct / 100), 2)) stored,
  line_tax numeric(14,2) generated always as (round(round(qty * unit_price * (1 - discount_pct / 100), 2) * vat_rate / 100, 2)) stored
);

-- ---------- Compras ----------
create table public.erp_purchase_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  number text,
  supplier_id uuid references public.erp_suppliers(id) on delete set null,
  order_date date not null default current_date,
  expected_date date,
  status text not null default 'draft' check (status in ('draft','sent','partial','received','cancelled')),
  subtotal numeric(14,2) not null default 0,
  tax_total numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  currency text not null default 'EUR',
  notes text,
  invoice_id uuid references public.erp_invoices(id) on delete set null,
  is_demo boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, number)
);
create table public.erp_po_lines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  po_id uuid not null references public.erp_purchase_orders(id) on delete cascade,
  position int not null default 0,
  item_id uuid references public.erp_items(id) on delete set null,
  description text not null,
  qty numeric(14,3) not null default 1,
  unit_price numeric(14,4) not null default 0,
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  vat_rate numeric(5,2) not null default 21,
  received_qty numeric(14,3) not null default 0,
  line_subtotal numeric(14,2) generated always as (round(qty * unit_price * (1 - discount_pct / 100), 2)) stored,
  line_tax numeric(14,2) generated always as (round(round(qty * unit_price * (1 - discount_pct / 100), 2) * vat_rate / 100, 2)) stored
);
alter table public.erp_stock_movements add constraint erp_stock_movements_po_fk foreign key (po_id) references public.erp_purchase_orders(id) on delete set null;
alter table public.erp_invoices add constraint erp_invoices_quote_fk foreign key (quote_id) references public.erp_quotes(id) on delete set null;
alter table public.erp_invoices add constraint erp_invoices_po_fk foreign key (po_id) references public.erp_purchase_orders(id) on delete set null;

-- ---------- RH ----------
create table public.erp_hr_records (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  member_id uuid not null references public.erp_members(id) on delete cascade,
  job_title text,
  department_id uuid references public.erp_departments(id) on delete set null,
  contract_type text not null default 'indefinite' check (contract_type in ('indefinite','temporary','part_time','internship','freelance','other')),
  start_date date, end_date date,
  weekly_hours numeric(4,1) not null default 40,
  vacation_days int not null default 22,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (member_id)
);
create table public.erp_time_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  member_id uuid not null references public.erp_members(id) on delete cascade,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  break_minutes int not null default 0 check (break_minutes >= 0),
  notes text,
  is_demo boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (clock_out is null or clock_out > clock_in)
);
create unique index erp_time_one_open on public.erp_time_entries(member_id) where clock_out is null;
create table public.erp_leave_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  member_id uuid not null references public.erp_members(id) on delete cascade,
  kind text not null default 'vacation' check (kind in ('vacation','personal','sick','other')),
  start_date date not null, end_date date not null,
  days numeric(5,1),
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  reason text,
  decided_by uuid, decided_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- ---------- Anexos (arquivos no Storage) ----------
create table public.erp_attachments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.erp_companies(id) on delete cascade,
  module text not null check (module in ('admin','finance','sales','marketing','hr','purchasing','inventory','clients','tasks','secretariat')),
  entity text not null,
  entity_id uuid not null,
  path text not null unique,
  file_name text not null,
  size_bytes bigint,
  mime text,
  uploaded_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- índices
create index on public.erp_invoices(company_id, direction, status, due_date);
create index on public.erp_invoice_lines(invoice_id);
create index on public.erp_fin_transactions(company_id, date);
create index on public.erp_fin_transactions(invoice_id);
create index on public.erp_opportunities(company_id, stage);
create index on public.erp_quotes(company_id, status);
create index on public.erp_quote_lines(quote_id);
create index on public.erp_purchase_orders(company_id, status);
create index on public.erp_po_lines(po_id);
create index on public.erp_stock_movements(item_id, created_at desc);
create index on public.erp_time_entries(company_id, member_id, clock_in desc);
create index on public.erp_leave_requests(company_id, member_id, start_date);
create index on public.erp_attachments(entity, entity_id);

-- ===== RLS por módulo =====
do $$
declare r record;
begin
  for r in select * from (values
    ('erp_fin_accounts','finance'),('erp_invoices','finance'),('erp_invoice_lines','finance'),('erp_fin_transactions','finance'),
    ('erp_campaigns','marketing'),
    ('erp_opportunities','sales'),('erp_quotes','sales'),('erp_quote_lines','sales'),
    ('erp_purchase_orders','purchasing'),('erp_po_lines','purchasing'),
    ('erp_items','inventory'),('erp_stock_movements','inventory')
  ) as v(t, m) loop
    execute format('alter table public.%I enable row level security', r.t);
    execute format('create policy %1$s_sel on public.%1$s for select to authenticated using (public.erp_can(company_id,%2$L,''view''))', r.t, r.m);
    execute format('create policy %1$s_ins on public.%1$s for insert to authenticated with check (public.erp_can(company_id,%2$L,''create''))', r.t, r.m);
    execute format('create policy %1$s_upd on public.%1$s for update to authenticated using (public.erp_can(company_id,%2$L,''edit'')) with check (public.erp_can(company_id,%2$L,''edit''))', r.t, r.m);
    execute format('create policy %1$s_del on public.%1$s for delete to authenticated using (public.erp_can(company_id,%2$L,''delete''))', r.t, r.m);
    execute format('create trigger %1$s_audit after insert or update or delete on public.%1$s for each row execute function public.erp_audit()', r.t);
  end loop;
end $$;

-- Compras e estoque se enxergam: quem compra vê os itens; quem cuida do estoque vê os pedidos
create policy erp_items_sel_purch on public.erp_items for select to authenticated using (public.erp_can(company_id,'purchasing','view') or public.erp_can(company_id,'sales','view'));
create policy erp_po_sel_inv on public.erp_purchase_orders for select to authenticated using (public.erp_can(company_id,'inventory','view'));
create policy erp_po_lines_sel_inv on public.erp_po_lines for select to authenticated using (public.erp_can(company_id,'inventory','view'));

-- RH: módulo hr, e cada pessoa vê a própria ficha, o próprio ponto e as próprias ausências
alter table public.erp_hr_records enable row level security;
alter table public.erp_time_entries enable row level security;
alter table public.erp_leave_requests enable row level security;
create policy erp_hr_records_sel on public.erp_hr_records for select to authenticated using (public.erp_can(company_id,'hr','view') or member_id = public.erp_member_id(company_id));
create policy erp_hr_records_ins on public.erp_hr_records for insert to authenticated with check (public.erp_can(company_id,'hr','create'));
create policy erp_hr_records_upd on public.erp_hr_records for update to authenticated using (public.erp_can(company_id,'hr','edit')) with check (public.erp_can(company_id,'hr','edit'));
create policy erp_hr_records_del on public.erp_hr_records for delete to authenticated using (public.erp_can(company_id,'hr','delete'));

create policy erp_time_sel on public.erp_time_entries for select to authenticated using (public.erp_can(company_id,'hr','view') or member_id = public.erp_member_id(company_id));
create policy erp_time_ins on public.erp_time_entries for insert to authenticated with check (public.erp_can(company_id,'hr','create') or member_id = public.erp_member_id(company_id));
create policy erp_time_upd on public.erp_time_entries for update to authenticated
  using (public.erp_can(company_id,'hr','edit') or (member_id = public.erp_member_id(company_id) and clock_out is null))
  with check (public.erp_can(company_id,'hr','edit') or member_id = public.erp_member_id(company_id));
create policy erp_time_del on public.erp_time_entries for delete to authenticated using (public.erp_can(company_id,'hr','delete'));

create policy erp_leave_sel on public.erp_leave_requests for select to authenticated using (public.erp_can(company_id,'hr','view') or member_id = public.erp_member_id(company_id));
create policy erp_leave_ins on public.erp_leave_requests for insert to authenticated with check (public.erp_can(company_id,'hr','create') or member_id = public.erp_member_id(company_id));
create policy erp_leave_upd on public.erp_leave_requests for update to authenticated
  using (public.erp_can(company_id,'hr','edit') or public.erp_can(company_id,'hr','approve') or member_id = public.erp_member_id(company_id))
  with check (public.erp_can(company_id,'hr','edit') or public.erp_can(company_id,'hr','approve') or member_id = public.erp_member_id(company_id));
create policy erp_leave_del on public.erp_leave_requests for delete to authenticated using (public.erp_can(company_id,'hr','delete'));

do $$
declare t text;
begin
  foreach t in array array['erp_hr_records','erp_time_entries','erp_leave_requests','erp_attachments'] loop
    execute format('create trigger %1$s_audit after insert or update or delete on public.%1$s for each row execute function public.erp_audit()', t);
  end loop;
  foreach t in array array['erp_items','erp_invoices','erp_campaigns','erp_opportunities','erp_quotes','erp_purchase_orders','erp_hr_records'] loop
    execute format('create trigger %1$s_touch before update on public.%1$s for each row execute function public.erp_touch()', t);
  end loop;
end $$;

-- Anexos: a permissão é a do módulo do registro
alter table public.erp_attachments enable row level security;
create policy erp_att_sel on public.erp_attachments for select to authenticated using (public.erp_can(company_id, module, 'view'));
create policy erp_att_ins on public.erp_attachments for insert to authenticated with check (public.erp_can(company_id, module, 'create') or public.erp_can(company_id, module, 'edit'));
create policy erp_att_del on public.erp_attachments for delete to authenticated using (public.erp_can(company_id, module, 'delete') or (uploaded_by = auth.uid() and public.erp_can(company_id, module, 'edit')));

-- ===== Regras de negócio =====

-- numeração sequencial por empresa, prefixo e ano: F2026-0001
create or replace function public.erp_next_number(p_company uuid, p_table text, p_prefix text, p_date date, p_extra text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_pref text := p_prefix || to_char(p_date, 'YYYY') || '-'; n int;
begin
  perform pg_advisory_xact_lock(hashtext(p_company::text || p_table || v_pref));
  execute format('select coalesce(max(substring(number from %L)::int), 0) from public.%I where company_id = $1 and number like $2 %s',
                 '^' || v_pref || '(\d+)$', p_table, coalesce(p_extra, ''))
    into n using p_company, v_pref || '%';
  return v_pref || lpad((n + 1)::text, 4, '0');
end $$;

-- linhas: herdar empresa do documento, bloquear documento fechado, recalcular totais
create or replace function public.erp_lines_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_parent uuid; v_company uuid; v_status text; v_dir text;
begin
  if tg_table_name = 'erp_invoice_lines' then
    v_parent := coalesce(new.invoice_id, old.invoice_id);
    select company_id, status, direction into v_company, v_status, v_dir from public.erp_invoices where id = v_parent;
    if v_status is not null and ((v_dir = 'sale' and v_status <> 'draft') or (v_dir = 'purchase' and v_status in ('paid','cancelled'))) then
      raise exception 'Documento fechado: as linhas não podem ser alteradas (status %)', v_status;
    end if;
  elsif tg_table_name = 'erp_quote_lines' then
    v_parent := coalesce(new.quote_id, old.quote_id);
    select company_id, status into v_company, v_status from public.erp_quotes where id = v_parent;
    if v_status in ('accepted','rejected','expired') then raise exception 'Proposta fechada: as linhas não podem ser alteradas'; end if;
  else
    v_parent := coalesce(new.po_id, old.po_id);
    select company_id, status into v_company, v_status from public.erp_purchase_orders where id = v_parent;
    if v_status in ('received','cancelled') and (tg_op <> 'UPDATE' or new.qty <> old.qty or new.unit_price <> old.unit_price
        or new.discount_pct <> old.discount_pct or new.vat_rate <> old.vat_rate or new.item_id is distinct from old.item_id) then
      raise exception 'Pedido fechado: as linhas não podem ser alteradas';
    end if;
    if tg_op = 'UPDATE' and new.received_qty <> old.received_qty and coalesce(current_setting('erp.internal', true), '') <> '1' then
      raise exception 'A quantidade recebida muda só pelo recebimento do pedido';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.company_id := v_company;
  return new;
end $$;

create or replace function public.erp_lines_totals()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_id uuid; s numeric; tx numeric;
begin
  if tg_table_name = 'erp_invoice_lines' then
    v_id := coalesce(new.invoice_id, old.invoice_id);
    select coalesce(sum(line_subtotal),0), coalesce(sum(line_tax),0) into s, tx from public.erp_invoice_lines where invoice_id = v_id;
    update public.erp_invoices set subtotal = s, tax_total = tx where id = v_id;
  elsif tg_table_name = 'erp_quote_lines' then
    v_id := coalesce(new.quote_id, old.quote_id);
    select coalesce(sum(line_subtotal),0), coalesce(sum(line_tax),0) into s, tx from public.erp_quote_lines where quote_id = v_id;
    update public.erp_quotes set subtotal = s, tax_total = tx, total = s + tx where id = v_id;
  else
    v_id := coalesce(new.po_id, old.po_id);
    select coalesce(sum(line_subtotal),0), coalesce(sum(line_tax),0) into s, tx from public.erp_po_lines where po_id = v_id;
    update public.erp_purchase_orders set subtotal = s, tax_total = tx, total = s + tx where id = v_id;
  end if;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['erp_invoice_lines','erp_quote_lines','erp_po_lines'] loop
    execute format('create trigger %1$s_guard before insert or update or delete on public.%1$s for each row execute function public.erp_lines_guard()', t);
    execute format('create trigger %1$s_totals after insert or update or delete on public.%1$s for each row execute function public.erp_lines_totals()', t);
  end loop;
end $$;

-- faturas: totais com retenção (IRPF), numeração ao emitir, bloqueios
create or replace function public.erp_invoice_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('erp.internal', true), '') = '1' then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.direction = 'sale' and old.status <> 'draft' then raise exception 'Fatura emitida não pode ser excluída; cancele-a'; end if;
    if old.paid_amount > 0 then raise exception 'Fatura com pagamentos não pode ser excluída'; end if;
    return old;
  end if;
  new.withholding_total := round(new.subtotal * new.withholding_rate / 100, 2);
  new.total := new.subtotal + new.tax_total - new.withholding_total;
  if tg_op = 'UPDATE' and old.direction = 'sale' and old.status <> 'draft' then
    if new.issue_date <> old.issue_date or new.client_id is distinct from old.client_id or new.withholding_rate <> old.withholding_rate
       or new.number is distinct from old.number or new.direction <> old.direction then
      raise exception 'Fatura emitida não pode ter dados fiscais alterados';
    end if;
    if new.status = 'draft' then raise exception 'Fatura emitida não volta a rascunho'; end if;
  end if;
  if new.status <> 'draft' and (tg_op = 'INSERT' or old.status = 'draft') then
    if new.status not in ('issued','cancelled') and tg_op = 'INSERT' then new.status := 'issued'; end if;
    if new.direction = 'sale' and new.status <> 'cancelled' then
      if new.client_id is null then raise exception 'Fatura de venda precisa de cliente'; end if;
      if not exists (select 1 from public.erp_invoice_lines where invoice_id = new.id) then raise exception 'Fatura sem linhas não pode ser emitida'; end if;
    end if;
    if new.number is null then
      new.number := public.erp_next_number(new.company_id, 'erp_invoices', case when new.direction = 'sale' then 'F' else 'R' end, new.issue_date,
                    format('and direction = %L', new.direction));
    end if;
    if new.due_date is null then new.due_date := new.issue_date + 30; end if;
  end if;
  return new;
end $$;
create trigger erp_invoices_rules before insert or update or delete on public.erp_invoices for each row execute function public.erp_invoice_rules();

-- pagamentos: validam a fatura e atualizam valor pago e status
create or replace function public.erp_tx_check()
returns trigger language plpgsql security definer set search_path = public as $$
declare v public.erp_invoices;
begin
  if new.invoice_id is not null then
    select * into v from public.erp_invoices where id = new.invoice_id;
    if v.company_id <> new.company_id then raise exception 'Fatura de outra empresa'; end if;
    if v.status in ('draft','cancelled') then raise exception 'Só faturas emitidas recebem pagamentos'; end if;
    if (v.direction = 'sale' and new.kind <> 'income') or (v.direction = 'purchase' and new.kind <> 'expense') then
      raise exception 'Fatura de venda recebe entrada; fatura de compra recebe saída';
    end if;
    new.client_id := coalesce(new.client_id, v.client_id);
    new.supplier_id := coalesce(new.supplier_id, v.supplier_id);
  end if;
  if not exists (select 1 from public.erp_fin_accounts a where a.id = new.account_id and a.company_id = new.company_id) then
    raise exception 'Conta de outra empresa';
  end if;
  return new;
end $$;
create trigger erp_fin_transactions_check before insert or update on public.erp_fin_transactions for each row execute function public.erp_tx_check();

create or replace function public.erp_invoice_recalc_paid(p_invoice uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v public.erp_invoices; p numeric;
begin
  if p_invoice is null then return; end if;
  select * into v from public.erp_invoices where id = p_invoice;
  if not found then return; end if;
  select coalesce(sum(amount),0) into p from public.erp_fin_transactions where invoice_id = p_invoice;
  update public.erp_invoices set paid_amount = p,
    status = case when v.status in ('draft','cancelled') then v.status
                  when p >= v.total and v.total > 0 then 'paid'
                  when p > 0 then 'partial' else 'issued' end
  where id = p_invoice;
end $$;
create or replace function public.erp_tx_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE','DELETE') then perform public.erp_invoice_recalc_paid(old.invoice_id); end if;
  if tg_op in ('INSERT','UPDATE') and (tg_op = 'INSERT' or new.invoice_id is distinct from old.invoice_id or new.amount <> old.amount) then
    perform public.erp_invoice_recalc_paid(new.invoice_id);
  end if;
  return null;
end $$;
create trigger erp_fin_transactions_after after insert or update or delete on public.erp_fin_transactions for each row execute function public.erp_tx_after();

-- oportunidades: probabilidade padrão por etapa, fechamento, cliente lead vira ativo ao ganhar
create or replace function public.erp_opp_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.stage <> old.stage then
    if tg_op = 'INSERT' and new.probability is not null then null;
    else
      new.probability := case new.stage when 'new' then 5 when 'contacted' then 10 when 'qualified' then 20 when 'visit' then 30
        when 'diagnosis' then 40 when 'proposal' then 50 when 'negotiation' then 65 when 'verbal' then 85 when 'won' then 100 else 0 end;
    end if;
    if new.stage in ('won','lost') then new.closed_at := coalesce(new.closed_at, now()); else new.closed_at := null; end if;
    if new.stage = 'won' and new.client_id is not null then
      update public.erp_clients set status = 'active' where id = new.client_id and status = 'lead';
    end if;
  end if;
  return new;
end $$;
create trigger erp_opportunities_rules before insert or update on public.erp_opportunities for each row execute function public.erp_opp_rules();

-- propostas: número na criação; aceita → oportunidade ganha
create or replace function public.erp_quote_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.number is null then
    new.number := public.erp_next_number(new.company_id, 'erp_quotes', 'P', new.issue_date);
  end if;
  if new.valid_until is null then new.valid_until := new.issue_date + 30; end if;
  if new.status = 'accepted' and (tg_op = 'INSERT' or old.status <> 'accepted') and new.opportunity_id is not null then
    update public.erp_opportunities set stage = 'won' where id = new.opportunity_id and stage <> 'won';
  end if;
  if new.status = 'sent' and (tg_op = 'INSERT' or old.status = 'draft') and new.opportunity_id is not null then
    update public.erp_opportunities set stage = 'proposal'
     where id = new.opportunity_id and stage in ('new','contacted','qualified','visit','diagnosis');
  end if;
  return new;
end $$;
create trigger erp_quotes_rules before insert or update on public.erp_quotes for each row execute function public.erp_quote_rules();

-- proposta aceita → fatura em rascunho
create or replace function public.erp_quote_to_invoice(p_quote uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare q public.erp_quotes; v_inv uuid;
begin
  select * into q from public.erp_quotes where id = p_quote;
  if not found or not public.erp_can(q.company_id,'finance','create') or not public.erp_can(q.company_id,'sales','view') then raise exception 'Sem permissão'; end if;
  if q.status <> 'accepted' then raise exception 'Só propostas aceitas viram fatura'; end if;
  if q.invoice_id is not null then return q.invoice_id; end if;
  insert into public.erp_invoices(company_id, direction, client_id, quote_id, notes, is_demo)
    values (q.company_id, 'sale', q.client_id, q.id, 'Proposta ' || q.number, q.is_demo) returning id into v_inv;
  insert into public.erp_invoice_lines(company_id, invoice_id, position, item_id, description, qty, unit_price, discount_pct, vat_rate)
    select company_id, v_inv, position, item_id, description, qty, unit_price, discount_pct, vat_rate from public.erp_quote_lines where quote_id = q.id;
  update public.erp_quotes set invoice_id = v_inv where id = q.id;
  return v_inv;
end $$;

-- pedidos de compra: número na criação
create or replace function public.erp_po_rules()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.number is null then
    new.number := public.erp_next_number(new.company_id, 'erp_purchase_orders', 'PC', new.order_date);
  end if;
  return new;
end $$;
create trigger erp_purchase_orders_rules before insert on public.erp_purchase_orders for each row execute function public.erp_po_rules();

-- receber pedido (tudo o que falta, ou quantidades por linha) → entrada no estoque
create or replace function public.erp_po_receive(p_po uuid, p_lines jsonb default null)
returns int language plpgsql security definer set search_path = public as $$
declare po public.erp_purchase_orders; l record; q numeric; n int := 0;
begin
  select * into po from public.erp_purchase_orders where id = p_po;
  if not found or not (public.erp_can(po.company_id,'purchasing','edit') or public.erp_can(po.company_id,'inventory','create')) then raise exception 'Sem permissão'; end if;
  if po.status in ('draft','cancelled','received') then raise exception 'Pedido precisa estar enviado para ser recebido'; end if;
  for l in select * from public.erp_po_lines where po_id = p_po order by position loop
    q := case when p_lines is null then l.qty - l.received_qty else coalesce((p_lines ->> l.id::text)::numeric, 0) end;
    q := least(q, l.qty - l.received_qty);
    if q > 0 then
      perform set_config('erp.internal', '1', true);
      update public.erp_po_lines set received_qty = received_qty + q where id = l.id;
      perform set_config('erp.internal', '', true);
      if l.item_id is not null then
        insert into public.erp_stock_movements(company_id, item_id, kind, qty, unit_cost, reason, reference, po_id, is_demo)
          values (po.company_id, l.item_id, 'in', q, round(l.unit_price * (1 - l.discount_pct / 100), 4), 'Recebimento de compra', po.number, po.id, po.is_demo);
      end if;
      n := n + 1;
    end if;
  end loop;
  update public.erp_purchase_orders set status = case
      when not exists (select 1 from public.erp_po_lines where po_id = p_po and received_qty < qty) then 'received' else 'partial' end
    where id = p_po;
  return n;
end $$;

-- pedido → fatura de compra em rascunho
create or replace function public.erp_po_to_invoice(p_po uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare po public.erp_purchase_orders; v_inv uuid;
begin
  select * into po from public.erp_purchase_orders where id = p_po;
  if not found or not public.erp_can(po.company_id,'finance','create') or not public.erp_can(po.company_id,'purchasing','view') then raise exception 'Sem permissão'; end if;
  if po.invoice_id is not null then return po.invoice_id; end if;
  insert into public.erp_invoices(company_id, direction, supplier_id, po_id, notes, is_demo)
    values (po.company_id, 'purchase', po.supplier_id, po.id, 'Pedido ' || po.number, po.is_demo) returning id into v_inv;
  insert into public.erp_invoice_lines(company_id, invoice_id, position, item_id, description, qty, unit_price, discount_pct, vat_rate)
    select company_id, v_inv, position, item_id, description, qty, unit_price, discount_pct, vat_rate from public.erp_po_lines where po_id = po.id;
  update public.erp_purchase_orders set invoice_id = v_inv where id = po.id;
  return v_inv;
end $$;

-- estoque: saldo e custo médio só mudam por movimentos; aviso de reposição vira tarefa de Compras
create or replace function public.erp_items_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.stock <> old.stock or new.avg_cost <> old.avg_cost) and coalesce(current_setting('erp.internal', true), '') <> '1' then
    raise exception 'O saldo do estoque só muda por movimentos';
  end if;
  return new;
end $$;
create trigger erp_items_guard before update on public.erp_items for each row execute function public.erp_items_guard();
create or replace function public.erp_items_ins()
returns trigger language plpgsql set search_path = public as $$
begin new.stock := 0; new.avg_cost := 0; return new; end $$;
create trigger erp_items_ins before insert on public.erp_items for each row execute function public.erp_items_ins();

create or replace function public.erp_stock_apply()
returns trigger language plpgsql security definer set search_path = public as $$
declare it public.erp_items; d numeric; v_new numeric; v_cost numeric; v_dept uuid; v_title text; v_prev text := coalesce(current_setting('erp.internal', true), '');
begin
  if tg_op = 'UPDATE' then raise exception 'Movimentos não podem ser editados; registre um ajuste'; end if;
  if tg_op = 'DELETE' then
    d := case old.kind when 'in' then -old.qty when 'out' then old.qty else -old.qty end;
    perform set_config('erp.internal', '1', true);
    update public.erp_items set stock = stock + d where id = old.item_id;
    perform set_config('erp.internal', v_prev, true);
    return old;
  end if;
  select * into it from public.erp_items where id = new.item_id for update;
  if it.company_id <> new.company_id then raise exception 'Item de outra empresa'; end if;
  d := case new.kind when 'in' then new.qty when 'out' then -new.qty else new.qty end;
  v_new := it.stock + d;
  if v_new < 0 then raise exception 'Saldo insuficiente: há % % de %', it.stock, it.unit, it.name; end if;
  v_cost := it.avg_cost;
  if new.kind = 'in' and new.unit_cost is not null and v_new > 0 then
    v_cost := round((greatest(it.stock,0) * it.avg_cost + new.qty * new.unit_cost) / v_new, 4);
  end if;
  perform set_config('erp.internal', '1', true);
  update public.erp_items set stock = v_new, avg_cost = v_cost where id = it.id;
  perform set_config('erp.internal', v_prev, true);
  if it.min_stock > 0 and v_new <= it.min_stock and it.stock > it.min_stock then
    v_title := 'Repor estoque: ' || it.name;
    select id into v_dept from public.erp_departments where company_id = it.company_id and code = 'H';
    if not exists (select 1 from public.erp_tasks where company_id = it.company_id and title = v_title and status not in ('done','cancelled')) then
      insert into public.erp_tasks(company_id, title, description, department_id, priority, due_date, is_demo)
        values (it.company_id, v_title, format('Saldo %s %s, mínimo %s %s.', v_new, it.unit, it.min_stock, it.unit), v_dept, 'high', current_date + 3, it.is_demo);
    end if;
  end if;
  return new;
end $$;
create trigger erp_stock_movements_apply before insert on public.erp_stock_movements for each row execute function public.erp_stock_apply();
create trigger erp_stock_movements_upd before update on public.erp_stock_movements for each row execute function public.erp_stock_apply();
create trigger erp_stock_movements_del after delete on public.erp_stock_movements for each row execute function public.erp_stock_apply();

-- ponto: cada pessoa registra o próprio; ninguém além do RH reescreve um registro fechado
create or replace function public.erp_time_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.erp_member_id(new.company_id);
begin
  if public.erp_can(new.company_id,'hr','edit') then return new; end if;
  if new.member_id <> v_me then raise exception 'Só é possível registrar o próprio ponto'; end if;
  if tg_op = 'INSERT' then
    if abs(extract(epoch from (new.clock_in - now()))) > 600 then raise exception 'A entrada é registrada com a hora atual'; end if;
    new.clock_out := null;
  else
    if new.clock_in <> old.clock_in or new.member_id <> old.member_id then raise exception 'A hora de entrada não pode ser alterada'; end if;
    if new.clock_out is not null and abs(extract(epoch from (new.clock_out - now()))) > 600 then raise exception 'A saída é registrada com a hora atual'; end if;
  end if;
  return new;
end $$;
create trigger erp_time_entries_rules before insert or update on public.erp_time_entries for each row execute function public.erp_time_rules();

-- ausências: dias úteis automáticos; só RH (aprovar) decide; a pessoa só pode cancelar o próprio pedido pendente
create or replace function public.erp_leave_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.erp_member_id(new.company_id); v_hr boolean := public.erp_can(new.company_id,'hr','approve');
begin
  if new.days is null or tg_op = 'UPDATE' and (new.start_date <> old.start_date or new.end_date <> old.end_date) then
    select count(*) into new.days from generate_series(new.start_date, new.end_date, interval '1 day') g where extract(isodow from g) < 6;
  end if;
  if tg_op = 'INSERT' then
    if not public.erp_can(new.company_id,'hr','create') and new.member_id <> v_me then raise exception 'Só é possível pedir para si'; end if;
    if new.status <> 'pending' and not v_hr then raise exception 'Pedido começa como pendente'; end if;
  elsif new.status <> old.status then
    if new.status in ('approved','rejected') then
      if not v_hr then raise exception 'Só o RH com permissão de aprovar decide'; end if;
      new.decided_by := auth.uid(); new.decided_at := now();
    elsif new.status = 'cancelled' and not v_hr and not (old.member_id = v_me and old.status = 'pending') then
      raise exception 'Só pedidos pendentes podem ser cancelados';
    end if;
  elsif not public.erp_can(new.company_id,'hr','edit') and old.status <> 'pending' then
    raise exception 'Pedido já decidido não pode ser alterado';
  end if;
  if not public.erp_can(new.company_id,'hr','edit') and tg_op = 'UPDATE' and new.member_id <> old.member_id then raise exception 'Não permitido'; end if;
  return new;
end $$;
create trigger erp_leave_requests_rules before insert or update on public.erp_leave_requests for each row execute function public.erp_leave_rules();

-- ===== Arquivos: bucket privado, pasta = empresa/módulo/... =====
insert into storage.buckets (id, name, public, file_size_limit)
  values ('erp-files', 'erp-files', false, 26214400)
  on conflict (id) do nothing;

create or replace function public.erp_storage_can(p_name text, p_action text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare f text[] := string_to_array(p_name, '/'); v_company uuid;
begin
  if array_length(f, 1) < 3 then return false; end if;
  begin v_company := f[1]::uuid; exception when others then return false; end;
  return public.erp_can(v_company, f[2], p_action) or (p_action = 'create' and public.erp_can(v_company, f[2], 'edit'));
end $$;

create policy erp_files_sel on storage.objects for select to authenticated using (bucket_id = 'erp-files' and public.erp_storage_can(name, 'view'));
create policy erp_files_ins on storage.objects for insert to authenticated with check (bucket_id = 'erp-files' and public.erp_storage_can(name, 'create'));
create policy erp_files_del on storage.objects for delete to authenticated using (bucket_id = 'erp-files' and (public.erp_storage_can(name, 'delete') or (owner = auth.uid() and public.erp_storage_can(name, 'create'))));

-- ===== Papéis novos e ampliação do Comercial =====
do $$
declare c record; v_role uuid;
begin
  for c in select id from public.erp_companies loop
    insert into public.erp_roles(company_id, name, description) values (c.id, 'Financeiro', 'Faturas, contas, lançamentos, fluxo de caixa e IVA') returning id into v_role;
    insert into public.erp_role_permissions(role_id, company_id, module, action)
      select v_role, c.id, m, a from unnest(array['finance']) m, unnest(array['view','create','edit','delete','approve','export']) a
      union all select v_role, c.id, m, 'view' from unnest(array['dashboard','clients','sales','purchasing']) m;
    insert into public.erp_roles(company_id, name, description) values (c.id, 'Recursos Humanos', 'Fichas, ponto, férias e ausências') returning id into v_role;
    insert into public.erp_role_permissions(role_id, company_id, module, action)
      select v_role, c.id, 'hr', a from unnest(array['view','create','edit','delete','approve','export']) a
      union all select v_role, c.id, 'dashboard', 'view';
    insert into public.erp_roles(company_id, name, description) values (c.id, 'Compras e estoque', 'Pedidos de compra, fornecedores, itens e movimentos') returning id into v_role;
    insert into public.erp_role_permissions(role_id, company_id, module, action)
      select v_role, c.id, m, a from unnest(array['purchasing','inventory']) m, unnest(array['view','create','edit','delete','export']) a
      union all select v_role, c.id, 'dashboard', 'view' union all select v_role, c.id, 'tasks', 'create';
    insert into public.erp_roles(company_id, name, description) values (c.id, 'Marketing', 'Campanhas e origem dos leads') returning id into v_role;
    insert into public.erp_role_permissions(role_id, company_id, module, action)
      select v_role, c.id, 'marketing', a from unnest(array['view','create','edit','delete','export']) a
      union all select v_role, c.id, m, 'view' from unnest(array['dashboard','sales','clients']) m;
    select id into v_role from public.erp_roles where company_id = c.id and name = 'Comercial';
    if v_role is not null then
      update public.erp_roles set description = 'Clientes, funil de vendas e propostas' where id = v_role;
      insert into public.erp_role_permissions(role_id, company_id, module, action)
        select v_role, c.id, 'sales', a from unnest(array['view','create','edit','export']) a
        union all select v_role, c.id, m, 'view' from unnest(array['marketing','inventory']) m
        on conflict do nothing;
    end if;
  end loop;
end $$;

-- ===== Limpeza dos dados de demonstração (inclui a Fase 2) =====
create or replace function public.erp_clear_demo(p_company uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int := 0; c int;
begin
  if not public.erp_can(p_company,'users','admin') then raise exception 'Sem permissão'; end if;
  perform set_config('erp.internal', '1', true);
  delete from public.erp_fin_transactions where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_invoices where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_quotes where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_opportunities where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_campaigns where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_stock_movements where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_purchase_orders where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_items where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_fin_accounts a where a.company_id = p_company and a.is_demo
    and not exists (select 1 from public.erp_fin_transactions t where t.account_id = a.id); get diagnostics c = row_count; n := n + c;
  delete from public.erp_time_entries where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_leave_requests where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_hr_records where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_tasks where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_inbox where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_events where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_correspondence where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_contracts where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_documents where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_assets where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_suppliers where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_contacts where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  delete from public.erp_clients where company_id = p_company and is_demo; get diagnostics c = row_count; n := n + c;
  perform set_config('erp.internal', '', true);
  return n;
end $$;

-- ===== Grants: nada para anônimos; gatilhos não chamáveis pela API =====
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname='public' and tablename like 'erp\_%' loop
    execute format('revoke all on public.%I from anon', r.tablename);
  end loop;
  for r in select p.oid::regprocedure as sig, pg_get_function_result(p.oid) as res from pg_proc p join pg_namespace n on n.oid=p.pronamespace
           where n.nspname='public' and p.proname like 'erp\_%' loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    if r.res = 'trigger' or r.sig::text like '%erp_next_number%' or r.sig::text like '%erp_invoice_recalc_paid%' then
      execute format('revoke execute on function %s from authenticated', r.sig);
    else
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;
