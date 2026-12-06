-- PhishGuard data model. Supabase Auth remains the only password store.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  retention_days integer not null default 0 check (retention_days in (0, 30, 90, 365)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.roles (
  id smallint generated always as identity primary key,
  name text not null unique check (name in ('user', 'admin'))
);
insert into public.roles (name) values ('user'), ('admin') on conflict (name) do nothing;

create table if not exists public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id smallint not null references public.roles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

create or replace function public.has_role(required_role text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
    where ur.user_id = (select auth.uid()) and r.name = required_role
  );
$$;
revoke all on function public.has_role(text) from public;
grant execute on function public.has_role(text) to authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  insert into public.user_roles(user_id, role_id)
  select new.id, id from public.roles where name = 'user' on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.email_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('text', 'eml', 'url')),
  subject text not null default '' check (char_length(subject) <= 998),
  sender text not null default '' check (char_length(sender) <= 320),
  verdict text not null check (verdict in ('SAFE', 'SUSPICIOUS', 'PHISHING')),
  risk_score smallint not null check (risk_score between 0 and 100),
  coverage_percent smallint not null check (coverage_percent between 0 and 100),
  summary text not null,
  model_version text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists email_analyses_user_created_idx on public.email_analyses(user_id, created_at desc);
create index if not exists email_analyses_user_verdict_idx on public.email_analyses(user_id, verdict, created_at desc);

create table if not exists public.email_indicators (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.email_analyses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  indicator_type text not null check (indicator_type in ('email', 'domain', 'url', 'header', 'attachment')),
  value text not null check (char_length(value) <= 2048),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists email_indicators_user_idx on public.email_indicators(user_id, created_at desc);
create index if not exists email_indicators_analysis_idx on public.email_indicators(analysis_id);

create table if not exists public.urls (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  analysis_id uuid references public.email_analyses(id) on delete cascade,
  normalized_url text not null check (char_length(normalized_url) <= 2048),
  hostname text not null check (char_length(hostname) <= 253),
  created_at timestamptz not null default now(),
  unique (user_id, analysis_id, normalized_url)
);
create index if not exists urls_user_created_idx on public.urls(user_id, created_at desc);

create table if not exists public.url_scan_results (
  id uuid primary key default gen_random_uuid(),
  url_id uuid not null references public.urls(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  verdict text not null check (verdict in ('SAFE', 'SUSPICIOUS', 'PHISHING')),
  risk_score smallint not null check (risk_score between 0 and 100),
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists url_scan_results_user_created_idx on public.url_scan_results(user_id, created_at desc);

create table if not exists public.analysis_findings (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.email_analyses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  severity text not null check (severity in ('info', 'low', 'medium', 'high', 'critical')),
  title text not null,
  description text not null,
  evidence text not null default '',
  recommendation text not null default '',
  score smallint not null default 0 check (score between 0 and 100),
  created_at timestamptz not null default now()
);
create index if not exists analysis_findings_analysis_idx on public.analysis_findings(analysis_id);
create index if not exists analysis_findings_user_idx on public.analysis_findings(user_id, created_at desc);

create table if not exists public.ml_predictions (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.email_analyses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (label in ('phishing', 'legitimate')),
  confidence numeric(5,4) not null check (confidence between 0 and 1),
  model_version text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.threat_intelligence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  indicator_type text not null check (indicator_type in ('url', 'domain')),
  indicator_hash text not null,
  provider text not null,
  verdict text not null check (verdict in ('malicious', 'clean', 'unknown', 'error')),
  details jsonb not null default '{}'::jsonb,
  checked_at timestamptz not null default now(),
  expires_at timestamptz not null,
  unique (user_id, indicator_hash, provider)
);
create index if not exists threat_intelligence_user_idx on public.threat_intelligence(user_id, checked_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_user_created_idx on public.audit_logs(user_id, created_at desc);

-- Shared, short-lived limiter state is accessible only through the service role RPC.
create table if not exists public.rate_limit_buckets (
  bucket_key text primary key,
  hits integer not null,
  reset_at timestamptz not null
);
alter table public.rate_limit_buckets enable row level security;
revoke all on public.rate_limit_buckets from anon, authenticated;

create or replace function public.consume_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare current_bucket public.rate_limit_buckets%rowtype;
begin
  if p_key is null or length(p_key) > 256 or p_limit < 1 or p_window_seconds < 1 then
    return jsonb_build_object('allowed', false, 'retry_after', 60);
  end if;
  insert into public.rate_limit_buckets(bucket_key, hits, reset_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (bucket_key) do update set
    hits = case when public.rate_limit_buckets.reset_at <= now() then 1 else public.rate_limit_buckets.hits + 1 end,
    reset_at = case when public.rate_limit_buckets.reset_at <= now() then now() + make_interval(secs => p_window_seconds) else public.rate_limit_buckets.reset_at end
  returning * into current_bucket;
  return jsonb_build_object(
    'allowed', current_bucket.hits <= p_limit,
    'retry_after', greatest(1, ceil(extract(epoch from (current_bucket.reset_at - now())))::integer)
  );
end;
$$;
revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.email_analyses enable row level security;
alter table public.email_indicators enable row level security;
alter table public.urls enable row level security;
alter table public.url_scan_results enable row level security;
alter table public.analysis_findings enable row level security;
alter table public.ml_predictions enable row level security;
alter table public.threat_intelligence enable row level security;
alter table public.audit_logs enable row level security;

create policy "profiles_select_own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "roles_read_authenticated" on public.roles for select to authenticated using (true);
create policy "user_roles_read_own_or_admin" on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or public.has_role('admin'));

create policy "analyses_select_own" on public.email_analyses for select to authenticated using (user_id = (select auth.uid()));
create policy "analyses_delete_own" on public.email_analyses for delete to authenticated using (user_id = (select auth.uid()));
create policy "indicators_select_own" on public.email_indicators for select to authenticated using (user_id = (select auth.uid()));
create policy "indicators_delete_own" on public.email_indicators for delete to authenticated using (user_id = (select auth.uid()));
create policy "urls_select_own" on public.urls for select to authenticated using (user_id = (select auth.uid()));
create policy "urls_delete_own" on public.urls for delete to authenticated using (user_id = (select auth.uid()));
create policy "url_results_select_own" on public.url_scan_results for select to authenticated using (user_id = (select auth.uid()));
create policy "findings_select_own" on public.analysis_findings for select to authenticated using (user_id = (select auth.uid()));
create policy "ml_select_own" on public.ml_predictions for select to authenticated using (user_id = (select auth.uid()));
create policy "threats_select_own" on public.threat_intelligence for select to authenticated using (user_id = (select auth.uid()));
create policy "audit_select_own_or_admin" on public.audit_logs for select to authenticated using (user_id = (select auth.uid()) or public.has_role('admin'));

-- Authenticated clients can read and delete their own records. All analysis
-- writes go through server code holding the server-only service role key.
grant select, delete on public.email_analyses, public.email_indicators, public.urls,
  public.url_scan_results, public.analysis_findings, public.ml_predictions,
  public.threat_intelligence to authenticated;
grant select on public.audit_logs to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.roles, public.user_roles to authenticated;
grant all on public.profiles, public.roles, public.user_roles, public.email_analyses,
  public.email_indicators, public.urls, public.url_scan_results, public.analysis_findings,
  public.ml_predictions, public.threat_intelligence, public.audit_logs,
  public.rate_limit_buckets to service_role;
grant usage, select on all sequences in schema public to service_role;

create or replace function public.delete_expired_analyses()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  affected integer;
  deleted_extra integer;
begin
  with expired as (
    delete from public.email_analyses a using public.profiles p
    where a.user_id = p.id and p.retention_days > 0
      and a.created_at < now() - make_interval(days => p.retention_days)
    returning a.user_id, a.id
  )
  insert into public.audit_logs(user_id, action, resource_type, resource_id, metadata)
  select user_id, 'analysis.retention_deleted', 'email_analysis', id, '{}'::jsonb from expired;
  get diagnostics affected = row_count;
  delete from public.threat_intelligence where expires_at <= now();
  get diagnostics deleted_extra = row_count;
  affected := affected + deleted_extra;
  delete from public.rate_limit_buckets where reset_at < now();
  get diagnostics deleted_extra = row_count;
  affected := affected + deleted_extra;
  return affected;
end;
$$;
revoke all on function public.delete_expired_analyses() from public, anon, authenticated;
grant execute on function public.delete_expired_analyses() to service_role;

create or replace function public.get_analysis_activity(p_days integer default 30)
returns table (day date, safe integer, suspicious integer, phishing integer)
language sql stable security invoker set search_path = '' as $$
  select (a.created_at at time zone 'UTC')::date as day,
    count(*) filter (where a.verdict = 'SAFE')::integer as safe,
    count(*) filter (where a.verdict = 'SUSPICIOUS')::integer as suspicious,
    count(*) filter (where a.verdict = 'PHISHING')::integer as phishing
  from public.email_analyses a
  where a.user_id = (select auth.uid())
    and a.created_at >= now() - make_interval(days => greatest(1, least(p_days, 90)))
  group by (a.created_at at time zone 'UTC')::date
  order by day;
$$;
revoke all on function public.get_analysis_activity(integer) from public, anon;
grant execute on function public.get_analysis_activity(integer) to authenticated;

