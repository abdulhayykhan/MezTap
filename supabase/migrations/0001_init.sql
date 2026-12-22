-- MezTap Phase 1 initial schema
-- Author: [Abdul Hayy Khan](https://abdulhayykhan.dev)
-- Date: 22 December 2026
-- Status: schema as code only. This file has not been applied anywhere.
--         No Supabase project has been created for MezTap yet. Creating one
--         is the owner's decision. See supabase/README.md before applying.
--
-- Design rules carried from docs/BLUEPRINT.md, docs/PRD.md and
-- docs/DECISIONS.md (D-07, D-08, D-09, D-11):
--   1. Tenant isolation: every business table carries outlet_id and Row
--      Level Security (RLS) only lets a signed-in member of an outlet read
--      or write that outlet's rows. Composite foreign keys of the form
--      (outlet_id, parent_id) also stop a row in one outlet from pointing
--      at a parent row in another outlet, even if application code is wrong.
--   2. Money is integer paisa (bigint), never floating point. Rs 1 = 100
--      paisa. Rates (tax, service charge, discount percent) are integer
--      basis points, where 10000 = 100 percent, so 8 percent = 800.
--   3. Primary keys are client-generated UUIDs, so an offline device can
--      create records and a sync retry can never create a duplicate bill.
--      gen_random_uuid() is only a fallback default.
--   4. Orders and payments are append-only in effect: payments, audit
--      entries and day closes have no update or delete policy and are
--      blocked by trigger as well. Corrections are new rows linked to the
--      original through a corrects_* column. Orders keep a status lifecycle
--      (open to paid or voided) but their money fields freeze once paid or
--      voided, and no business row can be deleted through the API.
--      Deactivation (is_active = false) replaces deletion for menu data.
--      Composite foreign keys therefore use the default NO ACTION on
--      delete: a referenced parent row cannot be removed under its
--      children, it is deactivated instead.
--   5. Tax and service charge are per-outlet configuration, never
--      hard-coded, and every bill stores the rates and prices charged.
--
-- Target: a Supabase Postgres database (the auth schema and auth.uid()
-- function are provided by Supabase). Applying this file is a deliberate,
-- manual step described in supabase/README.md.

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

-- Tenant root. An outlet is one cafe or fast food branch. Its id is the
-- outlet_id every other business table carries.
create table public.outlets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  city text,
  phone text,
  currency text not null default 'PKR' check (currency = 'PKR'),
  timezone text not null default 'Asia/Karachi',
  -- Tax and service charge configuration in basis points (10000 = 100%).
  -- Defaults are zero: MezTap never forces a tax the outlet does not charge.
  -- The owner sets real rates in setup, for example Sindh digital 800 and
  -- cash 1500 as checked in December 2026, re-verified at launch.
  tax_enabled boolean not null default false,
  tax_cash_bps integer not null default 0
    check (tax_cash_bps between 0 and 10000),
  tax_digital_bps integer not null default 0
    check (tax_digital_bps between 0 and 10000),
  service_charge_enabled boolean not null default false,
  service_charge_bps integer not null default 0
    check (service_charge_bps between 0 and 10000),
  -- Discounts above this amount need a manager or owner PIN (audited).
  cashier_discount_limit_paisa bigint not null default 0
    check (cashier_discount_limit_paisa >= 0),
  -- Bumped on every menu or price change so devices can tell their local
  -- menu copy is stale. A device keeps selling at the prices it has.
  menu_version bigint not null default 1 check (menu_version >= 1),
  settings jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.outlets is
  'Tenant root. One row per outlet. Every business table carries outlet_id pointing here, and RLS isolates outlets from each other.';

-- Which signed-in (Supabase Auth) users may access which outlet, and with
-- what role. Staff PINs are separate (public.staff): staff never need an
-- email account, the owner account uses proper authentication.
create table public.outlet_members (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null
    check (role in ('owner', 'manager', 'cashier', 'waiter', 'kitchen')),
  display_name text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, user_id)
);

comment on table public.outlet_members is
  'Membership and role of a Supabase Auth user in an outlet. All RLS policies check this table through security definer helper functions.';

-- Outlet staff who sign in on a shared device with a 4 digit PIN.
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  role text not null
    check (role in ('owner', 'manager', 'cashier', 'waiter', 'kitchen')),
  -- Salted slow hash of the PIN (for example Argon2id, bcrypt, scrypt or
  -- PBKDF2 with a per-staff salt stored inside the hash string). The plain
  -- PIN is never stored, logged or synced. See docs/SECURITY.md.
  pin_hash text not null check (char_length(pin_hash) >= 20),
  phone text,
  is_active boolean not null default true,
  -- Rate limiting state for PIN attempts on this staff record.
  failed_pin_attempts integer not null default 0
    check (failed_pin_attempts >= 0),
  pin_locked_until timestamptz,
  last_pin_attempt_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id)
);

comment on table public.staff is
  'Staff PIN identities for one outlet. pin_hash is a salted slow hash, never a plain PIN. Actions are stamped with the staff id that did them.';

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  -- Station that prepares items in this category by default.
  station text not null default 'kitchen'
    check (station in ('kitchen', 'counter')),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id)
);

create unique index categories_outlet_name_key
  on public.categories (outlet_id, lower(btrim(name)));

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(btrim(name)) > 0),
  description text,
  price_paisa bigint not null check (price_paisa >= 0),
  station text not null default 'kitchen'
    check (station in ('kitchen', 'counter')),
  is_favourite boolean not null default false,
  is_available boolean not null default true,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  image_url text,
  version bigint not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  -- Composite key: the category must belong to the same outlet.
  foreign key (outlet_id, category_id)
    references public.categories (outlet_id, id)
);

comment on column public.menu_items.price_paisa is
  'Current menu price in integer paisa. Bills snapshot the price charged, so changing this never rewrites history.';

-- Size or portion variants, for example half and full, small and large.
-- price_delta_paisa is added to the item price and may be negative for a
-- smaller portion.
create table public.item_variants (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  menu_item_id uuid not null,
  name text not null check (char_length(btrim(name)) > 0),
  price_delta_paisa bigint not null default 0,
  is_default boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  foreign key (outlet_id, menu_item_id)
    references public.menu_items (outlet_id, id) on delete cascade
);

create unique index item_variants_one_default_key
  on public.item_variants (menu_item_id)
  where is_default and is_active;

-- Modifier chips, for example extra cheese, less spicy, no onion.
-- menu_item_id null means the modifier is offered outlet-wide.
create table public.item_modifiers (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  menu_item_id uuid,
  name text not null check (char_length(btrim(name)) > 0),
  price_delta_paisa bigint not null default 0,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  foreign key (outlet_id, menu_item_id)
    references public.menu_items (outlet_id, id) on delete cascade
);

-- Named cafe_tables because "tables" is a poor table name in SQL tooling.
-- Table state (free, occupied, bill requested) is derived from open
-- orders, never stored here, so devices cannot disagree about it.
create table public.cafe_tables (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  label text not null check (char_length(btrim(label)) > 0),
  seats integer check (seats is null or seats > 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id)
);

create unique index cafe_tables_outlet_label_key
  on public.cafe_tables (outlet_id, lower(btrim(label)));

comment on table public.cafe_tables is
  'Physical tables of an outlet. Occupied or free state is derived from open orders, not stored on this row.';

-- One order or bill. Money fields are integer paisa and freeze once the
-- order is paid or voided (see the guard trigger in section 3). A void is
-- a status change with a reason plus an audit entry, never a deletion.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  cafe_table_id uuid,
  order_type text not null default 'dine_in'
    check (order_type in ('dine_in', 'takeaway', 'delivery', 'phone_whatsapp')),
  status text not null default 'open'
    check (status in ('open', 'held', 'bill_requested', 'paid', 'voided')),
  kitchen_status text not null default 'not_sent'
    check (kitchen_status in ('not_sent', 'preparing', 'ready', 'served')),
  -- Human bill number shown on receipts. Not unique: two offline devices
  -- can pick the same number, and sync must never reject a real bill over
  -- a display number. The UUID is the identity. Devices should prefix
  -- their bill numbers to keep collisions rare.
  bill_number text,
  customer_name text,
  customer_phone text,
  delivery_address text,
  note text,
  subtotal_paisa bigint not null default 0 check (subtotal_paisa >= 0),
  discount_paisa bigint not null default 0 check (discount_paisa >= 0),
  discount_bps integer check (discount_bps is null
    or discount_bps between 0 and 10000),
  discount_reason text,
  service_charge_paisa bigint not null default 0
    check (service_charge_paisa >= 0),
  service_charge_bps integer not null default 0
    check (service_charge_bps between 0 and 10000),
  tax_paisa bigint not null default 0 check (tax_paisa >= 0),
  tax_bps integer not null default 0 check (tax_bps between 0 and 10000),
  total_paisa bigint not null default 0 check (total_paisa >= 0),
  opened_by_staff_id uuid,
  closed_by_staff_id uuid,
  void_reason text,
  voided_by_staff_id uuid,
  voided_at timestamptz,
  -- Set when this order corrects an earlier one. The original stays as is.
  corrects_order_id uuid,
  -- Business date in the outlet timezone, supplied by the client, so a
  -- bill taken at 11:55 pm counts in that day even if it syncs after
  -- midnight.
  business_date date not null default current_date,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  version bigint not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  check (discount_paisa <= subtotal_paisa),
  check (total_paisa
    = subtotal_paisa - discount_paisa + service_charge_paisa + tax_paisa),
  check (status <> 'voided' or void_reason is not null),
  foreign key (outlet_id, cafe_table_id)
    references public.cafe_tables (outlet_id, id),
  foreign key (outlet_id, opened_by_staff_id)
    references public.staff (outlet_id, id),
  foreign key (outlet_id, closed_by_staff_id)
    references public.staff (outlet_id, id),
  foreign key (outlet_id, voided_by_staff_id)
    references public.staff (outlet_id, id),
  foreign key (outlet_id, corrects_order_id)
    references public.orders (outlet_id, id)
);

comment on table public.orders is
  'Orders and bills. Append-only in effect: no delete policy, money fields freeze when paid or voided, corrections are new linked rows.';

-- One line on an order. Name, variant, modifiers and price are snapshots
-- of what was charged, so later menu edits never change an old bill.
-- unit_price_paisa already includes variant and modifier deltas.
create table public.order_lines (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  order_id uuid not null,
  menu_item_id uuid,
  item_name_snapshot text not null
    check (char_length(btrim(item_name_snapshot)) > 0),
  variant_name_snapshot text,
  -- JSON array of objects, for example
  -- [{"name": "extra cheese", "price_delta_paisa": 10000}].
  modifiers_snapshot jsonb not null default '[]'::jsonb
    check (jsonb_typeof(modifiers_snapshot) = 'array'),
  quantity integer not null check (quantity > 0),
  unit_price_paisa bigint not null check (unit_price_paisa >= 0),
  line_total_paisa bigint not null check (line_total_paisa >= 0),
  station text not null default 'kitchen'
    check (station in ('kitchen', 'counter')),
  -- Each round sent to the kitchen fires its own KOT.
  round_number integer not null default 1 check (round_number >= 1),
  status text not null default 'active'
    check (status in ('active', 'cancelled')),
  cancel_reason text,
  note text,
  created_by_staff_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  check (line_total_paisa = quantity * unit_price_paisa),
  check (status <> 'cancelled' or cancel_reason is not null),
  foreign key (outlet_id, order_id)
    references public.orders (outlet_id, id) on delete cascade,
  foreign key (outlet_id, menu_item_id)
    references public.menu_items (outlet_id, id),
  foreign key (outlet_id, created_by_staff_id)
    references public.staff (outlet_id, id)
);

comment on table public.order_lines is
  'Order lines with price and name snapshots. Cancelled lines stay on the record with a reason. No delete policy.';

-- Money received against an order. Strictly append-only: no update or
-- delete policy, and a trigger blocks both. A refund or fix is a new row
-- with kind refund or correction, linked through corrects_payment_id.
-- Split and partial payments are simply several rows for one order.
-- MezTap records payments, it does not hold customer money in Phase 1.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  order_id uuid not null,
  kind text not null default 'payment'
    check (kind in ('payment', 'refund', 'correction')),
  method text not null
    check (method in ('cash', 'card', 'jazzcash', 'easypaisa', 'raast',
      'udhaar', 'other')),
  -- Positive for a payment, negative for a refund or correction.
  amount_paisa bigint not null check (amount_paisa <> 0),
  tendered_paisa bigint check (tendered_paisa is null or tendered_paisa >= 0),
  change_paisa bigint check (change_paisa is null or change_paisa >= 0),
  -- Wallet or card reference as typed by staff. Treat as sensitive.
  reference text,
  -- Named customer for udhaar (credit) payments.
  customer_name text,
  customer_phone text,
  received_by_staff_id uuid,
  corrects_payment_id uuid,
  reason text,
  business_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  check (kind = 'payment' or reason is not null),
  check (method <> 'udhaar' or customer_name is not null),
  check (change_paisa is null or tendered_paisa is null
    or change_paisa <= tendered_paisa),
  foreign key (outlet_id, order_id)
    references public.orders (outlet_id, id) on delete cascade,
  foreign key (outlet_id, received_by_staff_id)
    references public.staff (outlet_id, id),
  foreign key (outlet_id, corrects_payment_id)
    references public.payments (outlet_id, id)
);

comment on table public.payments is
  'Append-only payments in integer paisa. Refunds and corrections are new linked rows. No update or delete policy exists.';

-- Day expenses: sabzi, doodh, gas, wages, miscellaneous. A negative amount
-- is a correction and needs a reason.
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  category text not null check (char_length(btrim(category)) > 0),
  description text,
  amount_paisa bigint not null check (amount_paisa <> 0),
  payment_method text not null default 'cash'
    check (payment_method in ('cash', 'card', 'jazzcash', 'easypaisa',
      'raast', 'other')),
  receipt_url text,
  spent_by_staff_id uuid,
  corrects_expense_id uuid,
  reason text,
  business_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  check (amount_paisa > 0 or reason is not null),
  foreign key (outlet_id, spent_by_staff_id)
    references public.staff (outlet_id, id),
  foreign key (outlet_id, corrects_expense_id)
    references public.expenses (outlet_id, id)
);

-- Who did what, when, for how much, and why. Discounts above limit,
-- voids, refunds, price changes, PIN overrides and day-close corrections
-- all write a row here. Strictly append-only.
create table public.audit_entries (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  actor_staff_id uuid,
  actor_user_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(btrim(action)) > 0),
  entity_type text,
  entity_id uuid,
  amount_paisa bigint,
  reason text,
  device_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  foreign key (outlet_id, actor_staff_id)
    references public.staff (outlet_id, id)
);

comment on table public.audit_entries is
  'Append-only audit trail. Owner and manager can read it. Nobody can update or delete it through the API.';

-- Day closing (Hisaab). A closed day cannot be edited: a fix is a new row
-- with correction_of_id set. difference_paisa is counted minus expected,
-- so a negative value is cash short.
create table public.day_closes (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  business_date date not null,
  expected_cash_paisa bigint not null default 0,
  counted_cash_paisa bigint not null default 0
    check (counted_cash_paisa >= 0),
  difference_paisa bigint generated always as
    (counted_cash_paisa - expected_cash_paisa) stored,
  total_sales_paisa bigint not null default 0 check (total_sales_paisa >= 0),
  tax_collected_paisa bigint not null default 0
    check (tax_collected_paisa >= 0),
  discounts_paisa bigint not null default 0 check (discounts_paisa >= 0),
  voids_paisa bigint not null default 0 check (voids_paisa >= 0),
  expenses_paisa bigint not null default 0,
  net_cash_paisa bigint not null default 0,
  order_count integer not null default 0 check (order_count >= 0),
  closed_by_staff_id uuid,
  closed_at timestamptz not null default now(),
  note text,
  correction_of_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id),
  foreign key (outlet_id, closed_by_staff_id)
    references public.staff (outlet_id, id),
  foreign key (outlet_id, correction_of_id)
    references public.day_closes (outlet_id, id)
);

-- One original close per outlet per day. Corrections are extra rows.
create unique index day_closes_one_original_key
  on public.day_closes (outlet_id, business_date)
  where correction_of_id is null;

comment on table public.day_closes is
  'Day closing records. Append-only: a closed day is corrected with a new linked row, never edited.';

-- Sync outbox and inbox in one table. The client generates the event id
-- (UUID) on the device, so re-sending the same event after a dropped
-- connection hits the primary key and is a safe no-op instead of a
-- duplicate. Payload is the full record snapshot for the entity.
-- Payloads must never contain a plain PIN or any secret. A staff payload
-- carries pin_hash only, and sync rows are treated as sensitive.
create table public.sync_events (
  id uuid primary key,
  outlet_id uuid not null references public.outlets (id) on delete cascade,
  device_id text not null check (char_length(btrim(device_id)) > 0),
  entity_type text not null check (char_length(btrim(entity_type)) > 0),
  entity_id uuid not null,
  operation text not null
    check (operation in ('create', 'update', 'correction')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  status text not null default 'received'
    check (status in ('received', 'processed', 'rejected')),
  error text,
  client_created_at timestamptz,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outlet_id, id)
);

comment on table public.sync_events is
  'Idempotent sync inbox. Client UUID primary key makes retries safe. Payload is immutable after insert, enforced by trigger.';

-- ---------------------------------------------------------------------------
-- 2. Indexes
-- Every index leads with outlet_id: tenant-scoped queries are the only
-- queries the API is allowed to run, and RLS adds an outlet filter to all
-- of them.
-- ---------------------------------------------------------------------------

create index outlet_members_user_idx
  on public.outlet_members (user_id, outlet_id);
create index outlet_members_outlet_role_idx
  on public.outlet_members (outlet_id, role) where is_active;

create index staff_outlet_active_idx
  on public.staff (outlet_id, role) where is_active;

create index categories_outlet_sort_idx
  on public.categories (outlet_id, sort_order) where is_active;

create index menu_items_outlet_category_idx
  on public.menu_items (outlet_id, category_id, sort_order) where is_active;
create index menu_items_outlet_name_idx
  on public.menu_items (outlet_id, lower(name)) where is_active;

create index item_variants_outlet_item_idx
  on public.item_variants (outlet_id, menu_item_id, sort_order)
  where is_active;
create index item_modifiers_outlet_item_idx
  on public.item_modifiers (outlet_id, menu_item_id, sort_order)
  where is_active;

create index cafe_tables_outlet_sort_idx
  on public.cafe_tables (outlet_id, sort_order) where is_active;

create index orders_outlet_date_status_idx
  on public.orders (outlet_id, business_date, status);
create index orders_outlet_table_open_idx
  on public.orders (outlet_id, cafe_table_id, status)
  where status in ('open', 'held', 'bill_requested');
create index orders_outlet_kitchen_idx
  on public.orders (outlet_id, kitchen_status, opened_at)
  where status in ('open', 'bill_requested');
create index orders_outlet_bill_number_idx
  on public.orders (outlet_id, bill_number);

create index order_lines_outlet_order_idx
  on public.order_lines (outlet_id, order_id, round_number);
create index order_lines_outlet_item_idx
  on public.order_lines (outlet_id, menu_item_id);

create index payments_outlet_date_method_idx
  on public.payments (outlet_id, business_date, method);
create index payments_outlet_order_idx
  on public.payments (outlet_id, order_id);

create index expenses_outlet_date_idx
  on public.expenses (outlet_id, business_date, category);

create index audit_entries_outlet_created_idx
  on public.audit_entries (outlet_id, created_at desc);
create index audit_entries_outlet_entity_idx
  on public.audit_entries (outlet_id, entity_type, entity_id);

create index day_closes_outlet_date_idx
  on public.day_closes (outlet_id, business_date desc);

create index sync_events_outlet_received_idx
  on public.sync_events (outlet_id, received_at desc);
create index sync_events_outlet_entity_idx
  on public.sync_events (outlet_id, entity_type, entity_id);
create index sync_events_outlet_status_idx
  on public.sync_events (outlet_id, status) where status = 'received';

-- ---------------------------------------------------------------------------
-- 3. Triggers: updated_at, tenant immutability, append-only guards
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- A row can never move to another outlet. Tenant identity is fixed at
-- insert, which keeps RLS reasoning simple and sync payloads honest.
create or replace function public.prevent_outlet_change()
returns trigger
language plpgsql
as $$
begin
  if new.outlet_id is distinct from old.outlet_id then
    raise exception 'outlet_id cannot be changed';
  end if;
  return new;
end;
$$;

-- Hard append-only guard for payments, audit entries and day closes. This
-- holds even for a caller that bypasses RLS policies, short of a database
-- administrator deliberately disabling the trigger. Corrections are new
-- rows. Note the service role still bypasses RLS, so it must never ship
-- in the client (see docs/SECURITY.md).
create or replace function public.prevent_update_delete()
returns trigger
language plpgsql
as $$
begin
  raise exception '% is append-only: insert a correction row instead',
    tg_table_name;
end;
$$;

-- Orders have a status lifecycle, so updates are allowed while open. Once
-- paid or voided, money and identity fields freeze. While open, only
-- owner, manager and cashier members may change money fields through the
-- API, so a waiter or kitchen device cannot alter a discount by calling
-- the API directly. A null auth.uid() means a trusted server-side caller
-- (service role or direct SQL), which RLS already keeps out of clients.
create or replace function public.guard_order_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status in ('paid', 'voided') then
    if new.subtotal_paisa is distinct from old.subtotal_paisa
      or new.discount_paisa is distinct from old.discount_paisa
      or new.service_charge_paisa is distinct from old.service_charge_paisa
      or new.tax_paisa is distinct from old.tax_paisa
      or new.total_paisa is distinct from old.total_paisa
      or new.business_date is distinct from old.business_date
      or new.status is distinct from old.status then
      raise exception
        'a paid or voided order is frozen: insert a correction order';
    end if;
  elsif (new.subtotal_paisa is distinct from old.subtotal_paisa
      or new.discount_paisa is distinct from old.discount_paisa
      or new.service_charge_paisa is distinct from old.service_charge_paisa
      or new.tax_paisa is distinct from old.tax_paisa
      or new.total_paisa is distinct from old.total_paisa)
    and auth.uid() is not null
    and not public.has_outlet_role(old.outlet_id,
      array['owner', 'manager', 'cashier']) then
    raise exception 'this role cannot change order money fields';
  end if;
  return new;
end;
$$;

-- Order lines freeze with their order. Once the parent order is paid or
-- voided, a line cannot change quantity, price or status, so the lines
-- always add up to the bill that was charged. While the order is open, a
-- line can be cancelled with a reason, which keeps it on the record.
create or replace function public.guard_order_line_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_status text;
begin
  select o.status into v_order_status
  from public.orders o
  where o.outlet_id = old.outlet_id and o.id = old.order_id;

  if v_order_status in ('paid', 'voided')
    and (new.quantity is distinct from old.quantity
      or new.unit_price_paisa is distinct from old.unit_price_paisa
      or new.line_total_paisa is distinct from old.line_total_paisa
      or new.status is distinct from old.status
      or new.order_id is distinct from old.order_id) then
    raise exception
      'lines of a paid or voided order are frozen: use a correction';
  end if;
  return new;
end;
$$;

-- A sync event payload is the record the device sent. Only its processing
-- status may change after insert.
create or replace function public.guard_sync_event_update()
returns trigger
language plpgsql
as $$
begin
  if new.id is distinct from old.id
    or new.entity_type is distinct from old.entity_type
    or new.entity_id is distinct from old.entity_id
    or new.operation is distinct from old.operation
    or new.payload is distinct from old.payload
    or new.device_id is distinct from old.device_id then
    raise exception 'sync event payload is immutable';
  end if;
  return new;
end;
$$;

-- updated_at on every table. On append-only tables it simply never moves.
create trigger outlets_set_updated_at before update on public.outlets
  for each row execute function public.set_updated_at();
create trigger outlet_members_set_updated_at
  before update on public.outlet_members
  for each row execute function public.set_updated_at();
create trigger staff_set_updated_at before update on public.staff
  for each row execute function public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger menu_items_set_updated_at before update on public.menu_items
  for each row execute function public.set_updated_at();
create trigger item_variants_set_updated_at
  before update on public.item_variants
  for each row execute function public.set_updated_at();
create trigger item_modifiers_set_updated_at
  before update on public.item_modifiers
  for each row execute function public.set_updated_at();
create trigger cafe_tables_set_updated_at
  before update on public.cafe_tables
  for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();
create trigger order_lines_set_updated_at
  before update on public.order_lines
  for each row execute function public.set_updated_at();
create trigger payments_set_updated_at before update on public.payments
  for each row execute function public.set_updated_at();
create trigger expenses_set_updated_at before update on public.expenses
  for each row execute function public.set_updated_at();
create trigger audit_entries_set_updated_at
  before update on public.audit_entries
  for each row execute function public.set_updated_at();
create trigger day_closes_set_updated_at before update on public.day_closes
  for each row execute function public.set_updated_at();
create trigger sync_events_set_updated_at
  before update on public.sync_events
  for each row execute function public.set_updated_at();

-- outlet_id immutability on every table that carries one.
create trigger outlet_members_prevent_outlet_change
  before update on public.outlet_members
  for each row execute function public.prevent_outlet_change();
create trigger staff_prevent_outlet_change before update on public.staff
  for each row execute function public.prevent_outlet_change();
create trigger categories_prevent_outlet_change
  before update on public.categories
  for each row execute function public.prevent_outlet_change();
create trigger menu_items_prevent_outlet_change
  before update on public.menu_items
  for each row execute function public.prevent_outlet_change();
create trigger item_variants_prevent_outlet_change
  before update on public.item_variants
  for each row execute function public.prevent_outlet_change();
create trigger item_modifiers_prevent_outlet_change
  before update on public.item_modifiers
  for each row execute function public.prevent_outlet_change();
create trigger cafe_tables_prevent_outlet_change
  before update on public.cafe_tables
  for each row execute function public.prevent_outlet_change();
create trigger orders_prevent_outlet_change before update on public.orders
  for each row execute function public.prevent_outlet_change();
create trigger order_lines_prevent_outlet_change
  before update on public.order_lines
  for each row execute function public.prevent_outlet_change();
create trigger payments_prevent_outlet_change
  before update on public.payments
  for each row execute function public.prevent_outlet_change();
create trigger expenses_prevent_outlet_change
  before update on public.expenses
  for each row execute function public.prevent_outlet_change();
create trigger audit_entries_prevent_outlet_change
  before update on public.audit_entries
  for each row execute function public.prevent_outlet_change();
create trigger day_closes_prevent_outlet_change
  before update on public.day_closes
  for each row execute function public.prevent_outlet_change();
create trigger sync_events_prevent_outlet_change
  before update on public.sync_events
  for each row execute function public.prevent_outlet_change();

-- Append-only and guard triggers.
create trigger payments_append_only
  before update or delete on public.payments
  for each row execute function public.prevent_update_delete();
create trigger audit_entries_append_only
  before update or delete on public.audit_entries
  for each row execute function public.prevent_update_delete();
create trigger day_closes_append_only
  before update or delete on public.day_closes
  for each row execute function public.prevent_update_delete();
create trigger orders_guard_update before update on public.orders
  for each row execute function public.guard_order_update();
create trigger order_lines_guard_update before update on public.order_lines
  for each row execute function public.guard_order_line_update();
create trigger sync_events_guard_update before update on public.sync_events
  for each row execute function public.guard_sync_event_update();

-- ---------------------------------------------------------------------------
-- 4. Membership helper functions for RLS
-- Security definer so policies can check outlet_members without recursive
-- RLS evaluation. search_path is pinned empty and every name is qualified.
-- ---------------------------------------------------------------------------

create or replace function public.is_outlet_member(p_outlet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.outlet_members m
    where m.outlet_id = p_outlet_id
      and m.user_id = auth.uid()
      and m.is_active
  );
$$;

create or replace function public.has_outlet_role(
  p_outlet_id uuid,
  p_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.outlet_members m
    where m.outlet_id = p_outlet_id
      and m.user_id = auth.uid()
      and m.is_active
      and m.role = any (p_roles)
  );
$$;

-- Used only for the bootstrap step: the user who created an outlet may
-- insert their own owner membership before any membership exists.
create or replace function public.is_outlet_creator(p_outlet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.outlets o
    where o.id = p_outlet_id
      and o.created_by = auth.uid()
  );
$$;

revoke execute on function public.is_outlet_member(uuid) from public;
revoke execute on function public.has_outlet_role(uuid, text[]) from public;
revoke execute on function public.is_outlet_creator(uuid) from public;
grant execute on function public.is_outlet_member(uuid) to authenticated;
grant execute on function public.has_outlet_role(uuid, text[])
  to authenticated;
grant execute on function public.is_outlet_creator(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Row Level Security
-- RLS is enabled on every table. No policy is granted to the anon role, so
-- an unauthenticated request with only the anon key can read and write
-- nothing. The anon key is safe to ship in the client only because of
-- this. The service role bypasses RLS entirely and must never ship in the
-- client or be committed to the repository.
--
-- Policy shape, repeated per table:
--   select: members of the outlet (narrower where money or audit data is
--           involved, so waiter and kitchen roles never see day totals)
--   insert: members, or owner and manager for menu, staff and money setup
--   update: same shape as insert, and never for append-only tables
--   delete: no policy anywhere except outlet membership removal by the
--           owner. Business records are deactivated or corrected, not
--           deleted.
-- ---------------------------------------------------------------------------

alter table public.outlets enable row level security;
alter table public.outlet_members enable row level security;
alter table public.staff enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.item_variants enable row level security;
alter table public.item_modifiers enable row level security;
alter table public.cafe_tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.audit_entries enable row level security;
alter table public.day_closes enable row level security;
alter table public.sync_events enable row level security;

-- Outlets. A signed-in user creates an outlet as themselves, then inserts
-- their owner membership. The creator can see the outlet before that
-- membership exists, which the insert returning flow needs.
create policy outlets_select on public.outlets
  for select to authenticated
  using (public.is_outlet_member(id) or created_by = auth.uid());
create policy outlets_insert on public.outlets
  for insert to authenticated
  with check (created_by = auth.uid());
create policy outlets_update on public.outlets
  for update to authenticated
  using (public.has_outlet_role(id, array['owner']))
  with check (public.has_outlet_role(id, array['owner']));
-- No delete policy: closing an outlet is an administrator action with an
-- export first, never an API call.

-- Membership. Members can see their outlet roster. The owner manages it.
-- Bootstrap: an outlet creator may insert their own first membership.
create policy outlet_members_select on public.outlet_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_outlet_member(outlet_id));
create policy outlet_members_insert on public.outlet_members
  for insert to authenticated
  with check (
    public.has_outlet_role(outlet_id, array['owner'])
    or (user_id = auth.uid() and public.is_outlet_creator(outlet_id))
  );
create policy outlet_members_update on public.outlet_members
  for update to authenticated
  using (public.has_outlet_role(outlet_id, array['owner']))
  with check (public.has_outlet_role(outlet_id, array['owner']));
create policy outlet_members_delete on public.outlet_members
  for delete to authenticated
  using (public.has_outlet_role(outlet_id, array['owner']));

-- Staff PIN identities. Every member device needs the roster and PIN
-- hashes to run PIN switching offline, which is why pin_hash must be a
-- salted slow hash and PIN attempts are rate limited. Only owner and
-- manager change staff. No delete: set is_active false.
create policy staff_select on public.staff
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy staff_insert on public.staff
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy staff_update on public.staff
  for update to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']))
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));

-- Menu structure. Members read, owner and manager write prices and items.
-- Waiter and kitchen devices can never change a price through the API.
create policy categories_select on public.categories
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy categories_insert on public.categories
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy categories_update on public.categories
  for update to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']))
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));

create policy menu_items_select on public.menu_items
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy menu_items_insert on public.menu_items
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy menu_items_update on public.menu_items
  for update to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']))
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));

create policy item_variants_select on public.item_variants
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy item_variants_insert on public.item_variants
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy item_variants_update on public.item_variants
  for update to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']))
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));

create policy item_modifiers_select on public.item_modifiers
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy item_modifiers_insert on public.item_modifiers
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy item_modifiers_update on public.item_modifiers
  for update to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']))
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));

create policy cafe_tables_select on public.cafe_tables
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy cafe_tables_insert on public.cafe_tables
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy cafe_tables_update on public.cafe_tables
  for update to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']))
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));

-- Orders and lines. Every role works orders: waiter opens and adds,
-- kitchen marks preparing and ready, cashier bills. Money-field changes
-- are narrowed by the guard trigger, and paid or voided orders freeze.
-- No delete policy: void with a reason instead.
create policy orders_select on public.orders
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy orders_insert on public.orders
  for insert to authenticated
  with check (public.is_outlet_member(outlet_id));
create policy orders_update on public.orders
  for update to authenticated
  using (public.is_outlet_member(outlet_id))
  with check (public.is_outlet_member(outlet_id));

create policy order_lines_select on public.order_lines
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy order_lines_insert on public.order_lines
  for insert to authenticated
  with check (public.is_outlet_member(outlet_id));
create policy order_lines_update on public.order_lines
  for update to authenticated
  using (public.is_outlet_member(outlet_id))
  with check (public.is_outlet_member(outlet_id));

-- Payments. Cashier, manager and owner only, so waiter and kitchen roles
-- never see takings. Insert only: no update or delete policy, and the
-- append-only trigger blocks both as well.
create policy payments_select on public.payments
  for select to authenticated
  using (public.has_outlet_role(outlet_id,
    array['owner', 'manager', 'cashier']));
create policy payments_insert on public.payments
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id,
    array['owner', 'manager', 'cashier']));

-- Expenses and day closes are Hisaab data: owner and manager only.
create policy expenses_select on public.expenses
  for select to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy expenses_insert on public.expenses
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy expenses_update on public.expenses
  for update to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']))
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));

-- Audit entries. Any member action can append one. Only owner and manager
-- read the trail. No update or delete policy, trigger blocks both.
create policy audit_entries_select on public.audit_entries
  for select to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy audit_entries_insert on public.audit_entries
  for insert to authenticated
  with check (public.is_outlet_member(outlet_id));

-- Day closes. Insert only for owner and manager, read for owner and
-- manager, correction by new row. No update or delete policy.
create policy day_closes_select on public.day_closes
  for select to authenticated
  using (public.has_outlet_role(outlet_id, array['owner', 'manager']));
create policy day_closes_insert on public.day_closes
  for insert to authenticated
  with check (public.has_outlet_role(outlet_id, array['owner', 'manager']));

-- Sync events. Members append events and read their outlet events. Update
-- is allowed only so processing status can move; the guard trigger keeps
-- the payload immutable. No delete policy: the inbox is also a record of
-- what each device sent.
create policy sync_events_select on public.sync_events
  for select to authenticated
  using (public.is_outlet_member(outlet_id));
create policy sync_events_insert on public.sync_events
  for insert to authenticated
  with check (public.is_outlet_member(outlet_id));
create policy sync_events_update on public.sync_events
  for update to authenticated
  using (public.is_outlet_member(outlet_id))
  with check (public.is_outlet_member(outlet_id));

commit;

-- End of 0001_init.sql. Nothing in this file creates a Supabase project,
-- a user, an outlet or any seed data. See supabase/README.md.
