begin;
create table if not exists public.family_spaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('family','clan')),
  name text not null check (char_length(name) between 1 and 60),
  invite_code text not null unique default replace(gen_random_uuid()::text,'-','')
);
create table if not exists public.family_space_requests (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.family_spaces(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  source_family_id uuid references public.family_spaces(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60),
  state text not null default 'pending' check (state in ('pending','approved','rejected')),
  check (source_family_id is distinct from space_id)
);
create unique index if not exists one_person_application on public.family_space_requests(space_id,requester_id) where source_family_id is null;
create unique index if not exists one_family_application on public.family_space_requests(space_id,source_family_id) where source_family_id is not null;
create table if not exists public.family_space_memories (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.family_spaces(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  memory jsonb not null check (jsonb_typeof(memory) = 'object' and octet_length(memory::text) <= 6000000),
  created_at timestamptz not null default now()
);
alter table public.family_spaces enable row level security;
alter table public.family_space_requests enable row level security;
alter table public.family_space_memories enable row level security;
revoke all on public.family_spaces, public.family_space_requests, public.family_space_memories from public, anon, authenticated;

-- Direct personal membership. Used for group applications without recursive or transitive access.
create or replace function public.family_direct_access(p_space uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and (
    exists(select 1 from public.family_spaces where id=p_space and owner_id=p_user) or
    exists(select 1 from public.family_space_requests where space_id=p_space and requester_id=p_user
      and source_family_id is null and state='approved')
  )
$$;
create or replace function public.family_space_access(p_space uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.family_direct_access(p_space,p_user) or exists(
    select 1 from public.family_space_requests r where r.space_id=p_space and r.state='approved'
      and r.source_family_id is not null and public.family_direct_access(r.source_family_id,p_user)
  )
$$;
create or replace function public.create_family_space(p_kind text,p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
  insert into public.family_spaces(owner_id,kind,name) values(auth.uid(),p_kind,trim(p_name)) returning id into result;
  return result;
end $$;
create or replace function public.request_family_space(p_code text,p_name text,p_source_family uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.family_spaces; source_name text; result uuid;
begin
  if auth.uid() is null then raise exception 'LOGIN_REQUIRED'; end if;
  select * into target from public.family_spaces where invite_code=lower(trim(p_code));
  if not found then raise exception 'INVALID_INVITE'; end if;
  if p_source_family is null then
    if public.family_space_access(target.id,auth.uid()) then raise exception 'ALREADY_MEMBER'; end if;
    insert into public.family_space_requests(space_id,requester_id,label)
      values(target.id,auth.uid(),trim(p_name))
      on conflict(space_id,requester_id) where source_family_id is null
      do update set label=excluded.label,state='pending' where public.family_space_requests.state='rejected'
      returning id into result;
  else
    select name into source_name from public.family_spaces
      where id=p_source_family and kind='family' and owner_id=auth.uid();
    if not found or p_source_family=target.id then raise exception 'INVALID_SOURCE_FAMILY'; end if;
    insert into public.family_space_requests(space_id,requester_id,label,source_family_id)
      values(target.id,auth.uid(),source_name,p_source_family)
      on conflict(space_id,source_family_id) where source_family_id is not null
      do update set state='pending' where public.family_space_requests.state='rejected'
      returning id into result;
  end if;
  if result is null then raise exception 'APPLICATION_EXISTS'; end if;
  return result;
end $$;
create or replace function public.review_family_request(p_request uuid,p_approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.family_space_requests r set state=case when p_approve then 'approved' else 'rejected' end
  from public.family_spaces s
  where r.id=p_request and r.space_id=s.id and s.owner_id=auth.uid() and r.state='pending';
  if not found then raise exception 'REVIEW_NOT_AVAILABLE'; end if;
end $$;
create or replace function public.list_family_spaces()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'spaces', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'kind',s.kind,
      'owner',s.owner_id=auth.uid(),'code',case when s.owner_id=auth.uid() then s.invite_code end) order by s.name,s.id)
      from public.family_spaces s where public.family_space_access(s.id,auth.uid())), '[]'::jsonb),
    'applications', coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',s.name,'kind',s.kind,'state',r.state,'group',r.source_family_id is not null))
      from public.family_space_requests r join public.family_spaces s on s.id=r.space_id where r.requester_id=auth.uid()), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'space',s.name,'label',r.label,'group',r.source_family_id is not null))
      from public.family_space_requests r join public.family_spaces s on s.id=r.space_id where s.owner_id=auth.uid() and r.state='pending'), '[]'::jsonb)
  )
$$;
create or replace function public.list_family_space_memories(p_space uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.family_space_access(p_space,auth.uid()) then raise exception 'ACCESS_DENIED'; end if;
  return jsonb_build_object(
    'members', coalesce((select jsonb_agg(jsonb_build_object('name',r.label,'group',r.source_family_id is not null) order by r.label)
      from public.family_space_requests r where r.space_id=p_space and r.state='approved'),'[]'::jsonb),
    'memories', coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'memory',m.memory,'own',m.author_id=auth.uid()) order by m.created_at desc)
      from public.family_space_memories m where m.space_id=p_space),'[]'::jsonb)
  );
end $$;
create or replace function public.add_family_space_memory(p_space uuid,p_memory jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  if not public.family_space_access(p_space,auth.uid()) then raise exception 'ACCESS_DENIED'; end if;
  insert into public.family_space_memories(space_id,author_id,memory) values(p_space,auth.uid(),p_memory) returning id into result;
  return result;
end $$;
create or replace function public.remove_family_space_memory(p_memory uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.family_space_memories where id=p_memory and author_id=auth.uid();
  if not found then raise exception 'ACCESS_DENIED'; end if;
end $$;
revoke execute on function public.family_direct_access(uuid,uuid),public.family_space_access(uuid,uuid) from public, anon, authenticated;
revoke execute on function public.create_family_space(text,text),public.request_family_space(text,text,uuid),public.review_family_request(uuid,boolean),
  public.list_family_spaces(),public.list_family_space_memories(uuid),public.add_family_space_memory(uuid,jsonb),public.remove_family_space_memory(uuid)
  from public, anon;
grant execute on function public.create_family_space(text,text),public.request_family_space(text,text,uuid),public.review_family_request(uuid,boolean),
  public.list_family_spaces(),public.list_family_space_memories(uuid),public.add_family_space_memory(uuid,jsonb),public.remove_family_space_memory(uuid)
  to authenticated;
commit;
