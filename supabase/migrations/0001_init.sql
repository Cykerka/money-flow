-- ============================================================================
-- MONEY FLOW — migration 0001: full schema, RLS, change log, default data
-- Facts only are stored here; every derived number (balance, Safe to Spend,
-- progress, forecasts) is computed by @moneyflow/engine and never persisted.
-- All money values are integer minor units (cents), BIGINT.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Helpers
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- Tables
-- ----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  currency text not null default 'EUR',
  locale text not null default 'en',
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  onboarding_completed boolean not null default false,
  salary_day int check (salary_day is null or salary_day between 1 and 31),
  notification_settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  type text not null default 'cash' check (type in ('cash', 'card')),
  opening_balance_cents bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  icon text not null default 'tag',
  kind text not null check (kind in ('income', 'expense')),
  is_system boolean not null default false,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount_cents bigint not null check (amount_cents > 0),
  currency text not null default 'EUR',
  category_id uuid references public.categories (id) on delete set null,
  merchant text check (merchant is null or char_length(merchant) <= 80),
  note text check (note is null or char_length(note) <= 500),
  payment_method text check (payment_method is null or char_length(payment_method) <= 40),
  occurred_at timestamptz not null default now(),
  source text not null default 'manual' check (source in ('manual', 'ocr', 'ai', 'import')),
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Monthly',
  period text not null default 'monthly' check (period in ('monthly')),
  start_day int not null default 1 check (start_day between 1 and 28),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budget_items (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  limit_cents bigint not null check (limit_cents >= 0),
  priority int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (budget_id, category_id)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  icon text not null default 'flag',
  target_cents bigint not null check (target_cents > 0),
  deadline date,
  priority int not null default 0,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'deleted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  -- Signed: positive = deposit, negative = withdrawal.
  amount_cents bigint not null check (amount_cents <> 0),
  source text not null default 'manual' check (source in ('manual', 'budget', 'plan', 'completion')),
  note text check (note is null or char_length(note) <= 500),
  occurred_at timestamptz not null default now(),
  transaction_id uuid references public.transactions (id) on delete set null
);

create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Salary' check (char_length(name) between 1 and 80),
  amount_cents bigint not null check (amount_cents > 0),
  frequency text not null default 'monthly' check (frequency in ('weekly', 'biweekly', 'monthly')),
  next_date date not null,
  account_id uuid references public.accounts (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.planned_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  amount_cents bigint not null check (amount_cents > 0),
  due_date date not null,
  category_id uuid references public.categories (id) on delete set null,
  -- Non-null once paid: the linked transaction already reduced the balance.
  transaction_id uuid references public.transactions (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  amount_cents bigint not null check (amount_cents > 0),
  period text not null check (period in ('weekly', 'monthly', 'yearly')),
  next_charge_date date not null,
  category_id uuid references public.categories (id) on delete set null,
  reminder_days_before int not null default 2 check (reminder_days_before between 0 and 14),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New conversation' check (char_length(title) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  -- AI proposal (typed patch) and its lifecycle — never applied without user confirmation.
  proposal jsonb,
  proposal_status text not null default 'none' check (proposal_status in ('none', 'pending', 'accepted', 'rejected', 'edited')),
  created_at timestamptz not null default now()
);

-- Append-only audit trail: the foundation for Undo (restore `before`).
-- Clients get SELECT only; writes happen through triggers.
create table public.change_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entity text not null,
  entity_id uuid,
  action text not null check (action in ('create', 'update', 'delete', 'undo')),
  before jsonb,
  after jsonb,
  source text not null default 'system' check (source in ('system', 'manual', 'ai', 'onboarding', 'undo')),
  created_at timestamptz not null default now()
);

create table public.user_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  last_in_plan_date date,
  updated_at timestamptz not null default now()
);

create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code text not null,
  unlocked_at timestamptz not null default now(),
  unique (user_id, code)
);

-- ----------------------------------------------------------------------------
-- Indexes
-- ----------------------------------------------------------------------------

create index idx_transactions_user_date on public.transactions (user_id, occurred_at desc);
create index idx_transactions_user_category on public.transactions (user_id, category_id);
create index idx_categories_user on public.categories (user_id, kind);
create index idx_goals_user_status on public.goals (user_id, status);
create index idx_goal_contributions_goal on public.goal_contributions (goal_id, occurred_at desc);
create index idx_budget_items_budget on public.budget_items (budget_id);
create index idx_incomes_user on public.incomes (user_id, active);
create index idx_planned_expenses_user_date on public.planned_expenses (user_id, due_date);
create index idx_subscriptions_user on public.subscriptions (user_id, active);
create index idx_chat_messages_session on public.chat_messages (session_id, created_at);
create index idx_change_log_user on public.change_log (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- updated_at triggers
-- ----------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'accounts', 'categories', 'transactions', 'budgets', 'budget_items',
    'goals', 'incomes', 'planned_expenses', 'subscriptions', 'chat_sessions',
    'chat_messages', 'user_stats'
  ]
  loop
    execute format('create trigger trg_%s_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- change_log triggers (append-only audit on all user data tables)
-- ----------------------------------------------------------------------------

create or replace function public.log_change()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_entity_id uuid;
begin
  if tg_op = 'DELETE' then
    v_user := old.user_id;
    v_entity_id := old.id;
  else
    v_user := new.user_id;
    v_entity_id := new.id;
  end if;

  if v_user is not null then
    insert into public.change_log (user_id, entity, entity_id, action, before, after, source)
    values (
      v_user,
      tg_table_name,
      v_entity_id,
      case tg_op when 'INSERT' then 'create' when 'UPDATE' then 'update' else 'delete' end,
      case tg_op when 'INSERT' then null else to_jsonb(old) end,
      case tg_op when 'DELETE' then null else to_jsonb(new) end,
      'system'
    );
  end if;

  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'accounts', 'categories', 'transactions', 'budgets', 'budget_items',
    'goals', 'goal_contributions', 'incomes', 'planned_expenses', 'subscriptions'
  ]
  loop
    execute format('create trigger trg_%s_log_change after insert or update or delete on public.%I for each row execute function public.log_change()', t, t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- New user bootstrap: profile + default categories
-- ----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));

  insert into public.categories (user_id, name, icon, kind, is_system, sort_order) values
    (new.id, 'Food', 'restaurant', 'expense', true, 1),
    (new.id, 'Shopping', 'cart', 'expense', true, 2),
    (new.id, 'Transport', 'car', 'expense', true, 3),
    (new.id, 'Entertainment', 'film', 'expense', true, 4),
    (new.id, 'Bills', 'receipt', 'expense', true, 5),
    (new.id, 'Health', 'heart', 'expense', true, 6),
    (new.id, 'Education', 'book', 'expense', true, 7),
    (new.id, 'Subscriptions', 'repeat', 'expense', true, 8),
    (new.id, 'Other', 'ellipsis', 'expense', true, 9),
    (new.id, 'Salary', 'cash', 'income', true, 1),
    (new.id, 'Other Income', 'plus', 'income', true, 2);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Row Level Security: every table is strictly user-scoped
-- ----------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'accounts', 'categories', 'transactions', 'budgets', 'budget_items',
    'goals', 'goal_contributions', 'incomes', 'planned_expenses', 'subscriptions',
    'chat_sessions', 'chat_messages', 'achievements'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('create policy %I on public.%I for select using (auth.uid() = user_id)', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert with check (auth.uid() = user_id)', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete using (auth.uid() = user_id)', t || '_delete', t);
  end loop;
end $$;

-- profiles: the row IS the user.
alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (auth.uid() = id);
drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles for insert with check (auth.uid() = id);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists profiles_delete on public.profiles;
create policy profiles_delete on public.profiles for delete using (auth.uid() = id);

-- user_stats: same layout as other user tables but keyed by user_id.
alter table public.user_stats enable row level security;
drop policy if exists user_stats_select on public.user_stats;
create policy user_stats_select on public.user_stats for select using (auth.uid() = user_id);
drop policy if exists user_stats_insert on public.user_stats;
create policy user_stats_insert on public.user_stats for insert with check (auth.uid() = user_id);
drop policy if exists user_stats_update on public.user_stats;
create policy user_stats_update on public.user_stats for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- change_log: read-only for clients (SELECT only) — the audit trail must not
-- be editable from the app; writes come from the security-definer trigger.
alter table public.change_log enable row level security;
drop policy if exists change_log_select on public.change_log;
create policy change_log_select on public.change_log for select using (auth.uid() = user_id);
