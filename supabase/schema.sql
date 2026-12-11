-- ============================================================
-- Schema SQL cho vanban.bagia.edu.vn (Supabase PostgreSQL)
-- ============================================================

create extension if not exists "pgcrypto";

-- 1. Bảng Profiles (Người dùng & Phân quyền)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'member' check (role in ('superadmin', 'admin', 'member')),
  department_id uuid,
  created_at timestamptz not null default now()
);

-- Tự động gán superadmin cho 2 email đặc quyền
create or replace function public.handle_new_user()
returns trigger as $fn$
declare
  assigned_role text := 'member';
begin
  if lower(new.email) in ('tanbaobg@gmail.com', 'tanbaodl@gmail.com') then
    assigned_role := 'superadmin';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), assigned_role)
  on conflict (id) do update
    set email = excluded.email,
        role = case
          when lower(excluded.email) in ('tanbaobg@gmail.com', 'tanbaodl@gmail.com') then 'superadmin'
          else public.profiles.role
        end;
  return new;
end;
$fn$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Bảng Departments (Bộ phận & Mô tả vai trò cho AI)
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null,
  head_email text,
  created_at timestamptz not null default now()
);

-- 3. Bảng Drive Accounts (Quản lý tài khoản Google Drive chứa myApp/QuanLyVanBan/)
create table if not exists public.drive_accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  my_app_folder_id text,
  root_folder_id text not null,
  refresh_token text not null,
  status text not null default 'active' check (status in ('active', 'pending_migration', 'revoked')),
  connected_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.drive_invitations (
  id uuid primary key default gen_random_uuid(),
  target_email text not null,
  token text not null unique,
  invited_by uuid references public.profiles(id),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'expired')),
  expires_at timestamptz not null default (now() + interval '48 hours'),
  created_at timestamptz not null default now()
);

-- View an toàn cho client (không lộ refresh_token)
create or replace view public.drive_accounts_public as
select id, email, my_app_folder_id, root_folder_id, status, connected_by, created_at, revoked_at
from public.drive_accounts;

-- 4. Bảng Documents (Metadata văn bản đã duyệt + Link file gốc trên Drive)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null,
  keywords text[] not null default '{}',
  original_filename text not null,
  mime_type text,
  file_size bigint,
  drive_file_id text,
  drive_web_view_link text,
  drive_account_id uuid references public.drive_accounts(id),
  approved_by uuid references public.profiles(id),
  approved_by_email text not null,
  approved_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_documents_keywords on public.documents using gin (keywords);
create index if not exists idx_documents_approved_at on public.documents (approved_at desc);

-- 5. Bảng Tasks (Danh sách nhiệm vụ theo bộ phận)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  department_id uuid references public.departments(id) on delete set null,
  department_name text not null,
  task_description text not null,
  deliverable text not null default '',
  due_date date,
  status text not null default 'upcoming' check (status in ('upcoming', 'in_progress', 'done')),
  kpi_progress integer not null default 0 check (kpi_progress >= 0 and kpi_progress <= 100),
  kpi_quantity text not null default '',
  kpi_quality text not null default '',
  notes text default '',
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_tasks_status on public.tasks (status);
create index if not exists idx_tasks_due_date on public.tasks (due_date asc);

-- 6. Bảng AI API Keys (Lưu danh sách nhiều Gemini API Key để xoay vòng tự động)
create table if not exists public.ai_api_keys (
  id uuid primary key default gen_random_uuid(),
  label text not null default 'Gemini Key',
  api_key text not null unique,
  is_active boolean not null default true,
  last_error text,
  added_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 7. Bật RLS & Chính sách bảo mật
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.drive_accounts enable row level security;
alter table public.drive_invitations enable row level security;
alter table public.documents enable row level security;
alter table public.tasks enable row level security;
alter table public.ai_api_keys enable row level security;

-- Helper check role
create or replace function public.is_admin_or_superadmin()
returns boolean as $fn$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'superadmin')
  );
$fn$ language sql security definer stable;

create or replace function public.is_superadmin()
returns boolean as $fn$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'superadmin'
  );
$fn$ language sql security definer stable;

-- Policies: Profiles
create policy "Authenticated users read profiles" on public.profiles for select to authenticated using (true);
create policy "Superadmin update roles" on public.profiles for update to authenticated using (public.is_superadmin());

-- Policies: Departments
create policy "Authenticated users read departments" on public.departments for select to authenticated using (true);
create policy "Admin manage departments" on public.departments for all to authenticated using (public.is_admin_or_superadmin());

-- Policies: Drive Invitations
create policy "Superadmin read invitations" on public.drive_invitations for select to authenticated using (public.is_superadmin());

-- Policies: Documents
create policy "Authenticated users read documents" on public.documents for select to authenticated using (true);
create policy "Admin insert/update documents" on public.documents for all to authenticated using (public.is_admin_or_superadmin());

-- Policies: Tasks
create policy "Authenticated users read tasks" on public.tasks for select to authenticated using (true);
create policy "Authenticated users update task status" on public.tasks for update to authenticated using (true);
create policy "Admin insert/delete tasks" on public.tasks for insert to authenticated with check (public.is_admin_or_superadmin());
create policy "Admin delete tasks" on public.tasks for delete to authenticated using (public.is_admin_or_superadmin());

-- Danh mục bộ phận mặc định để rỗng, quản trị viên tự thiết lập hoặc dùng nút Gợi ý AI trên giao diện.

-- ============================================================
-- Lớp dạy của giáo viên (Google Drive cá nhân) — Spec 006
-- ============================================================
create table if not exists public.teacher_google_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  refresh_token text not null,
  scopes text not null default '',
  updated_at timestamptz not null default now()
);
-- Không tạo policy nào: client không đọc được refresh token, chỉ Edge Function (service_role) truy cập.
alter table public.teacher_google_tokens enable row level security;

create table if not exists public.teacher_classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  folder_name text not null,
  drive_folder_id text not null,
  ds_sheet_id text,
  ds_sheet_url text,
  updated_at timestamptz not null default now(),
  unique (owner_id, folder_name)
);
alter table public.teacher_classes enable row level security;

drop policy if exists "Teacher reads own classes" on public.teacher_classes;
create policy "Teacher reads own classes" on public.teacher_classes
  for select to authenticated using (owner_id = auth.uid());

grant all on public.teacher_google_tokens to service_role;
grant all on public.teacher_classes to authenticated, service_role;
