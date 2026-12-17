begin;
create table if not exists public.family_room_items (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.family_spaces(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('role','entry','album','photo','story')),
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=6000000),
  version integer not null default 1,
  linked_user uuid references auth.users(id) on delete set null,
  claimant uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists family_room_items_space on public.family_room_items(space_id,created_at);
create unique index if not exists family_room_link_once on public.family_room_items(space_id,linked_user) where linked_user is not null;
alter table public.family_room_items enable row level security;
revoke all on public.family_room_items from public,anon,authenticated;

create or replace function public.family_room_read(p_space uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare owner uuid;
begin
  select owner_id into owner from public.family_spaces where id=p_space and kind='family';
  if owner is null or not public.family_space_access(p_space,auth.uid()) then raise exception 'ACCESS_DENIED'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'data',payload,'version',version,'createdAt',created_at,
    'editable',case when kind='role' then coalesce(linked_user,author_id)=auth.uid() or owner=auth.uid() else author_id=auth.uid() end,
    'canComplete',kind='entry' and payload->>'type'='plan' and (author_id=auth.uid() or exists(
      select 1 from public.family_room_items role where role.space_id=p_space and role.kind='role'
        and role.id::text=i.payload->>'ownerId' and role.linked_user=auth.uid())),
    'linked',linked_user is not null,'mine',coalesce(linked_user=auth.uid(),false),'pending',claimant is not null,
    'myRequest',coalesce(claimant=auth.uid(),false),'review',owner=auth.uid() and claimant is not null,
    'claimantName',case when owner=auth.uid() then coalesce((select r.label from public.family_space_requests r
      where r.space_id=p_space and r.requester_id=i.claimant and r.source_family_id is null and r.state='approved'),
      (select nullif(profile.nickname,'') from public.memory_profiles profile where profile.user_id=i.claimant),'家庭成员') end)
    order by created_at,id) from public.family_room_items i where i.space_id=p_space),'[]'::jsonb);
end $$;

create or replace function public.family_room_save(p_space uuid,p_id uuid,p_kind text,p_data jsonb,p_version integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid; owner uuid; member uuid := auth.uid();
begin
  select owner_id into owner from public.family_spaces where id=p_space and kind='family';
  if owner is null or not public.family_space_access(p_space,member) then raise exception 'ACCESS_DENIED'; end if;
  if p_kind not in ('role','entry','album','photo','story') or jsonb_typeof(p_data)<>'object'
    or coalesce(char_length(trim(p_data->>'title')),0) not between 1 and 100 then raise exception 'INVALID_ITEM'; end if;
  if p_kind='entry' and (coalesce(p_data->>'range','') not in ('day','month','year')
    or coalesce(p_data->>'type','') not in ('plan','goal','summary')
    or coalesce(p_data->>'date','') !~ '^(19[0-9]{2}|20[0-9]{2}|2100)-[0-9]{2}-[0-9]{2}$') then
    raise exception 'INVALID_PERIOD';
  end if;
  if nullif(p_data->>'date','') is not null and
    ((p_data->>'date')::date < date '1900-01-01' or (p_data->>'date')::date > date '2100-12-31') then
    raise exception 'INVALID_PERIOD';
  end if;
  if p_kind='entry' and p_data->>'type'='goal' and (p_data ? 'completedCount' or p_data ? 'targetCount') then
    if coalesce(p_data->>'completedCount','') !~ '^[0-9]{1,6}$'
      or coalesce(p_data->>'targetCount','') !~ '^[1-9][0-9]{0,5}$' then raise exception 'INVALID_GOAL'; end if;
    if (p_data->>'completedCount')::integer > (p_data->>'targetCount')::integer then raise exception 'INVALID_GOAL'; end if;
  end if;
  if p_kind='entry' and p_data->>'type'='summary' and
    coalesce(nullif(trim(p_data->>'body'),''),nullif(p_data->>'photo',''),nullif(p_data->>'audio','')) is null then
    raise exception 'EMPTY_SUMMARY';
  end if;
  if exists (
    select 1 from (values ('entryId','entry'),('relatedId','entry'),('albumId','album'),('narratorId','role'),('ownerId','role')) as link(field,kind)
    where nullif(p_data->>link.field,'') is not null and not exists (
      select 1 from public.family_room_items i where i.space_id=p_space and i.kind=link.kind and i.id::text=p_data->>link.field)
  ) then raise exception 'INVALID_REFERENCE'; end if;
  if exists (
    select 1 from jsonb_array_elements_text(coalesce(p_data->'people','[]'::jsonb)) person
    where not exists(select 1 from public.family_room_items i where i.space_id=p_space and i.kind='role' and i.id::text=person)
  ) then raise exception 'INVALID_REFERENCE'; end if;
  if nullif(p_data->>'publicationId','') is not null and not exists (
    select 1 from public.bookstore_publications p where p.id::text=p_data->>'publicationId'
      and p.space_id=p_space and p.audience='family' and public.bookstore_can_read(p)
  ) then raise exception 'INVALID_REFERENCE'; end if;
  if nullif(p_data->>'chronicleParentId','') is not null and not exists (
    select 1 from public.family_room_items i where i.space_id=p_space and i.id::text=p_data->>'chronicleParentId'
      and i.kind in ('photo','story','entry')
  ) then raise exception 'INVALID_REFERENCE'; end if;
  if p_id is null then
    insert into public.family_room_items(space_id,author_id,kind,payload)
      values(p_space,member,p_kind,p_data) returning id into result;
  else
    update public.family_room_items i set payload=p_data,version=version+1
      where i.id=p_id and i.space_id=p_space and i.kind=p_kind and i.version=p_version
      and (case when i.kind='role' then coalesce(i.linked_user,i.author_id)=member or owner=member else i.author_id=member end)
      returning i.id into result;
    if result is null then raise exception 'ITEM_CHANGED_OR_FORBIDDEN'; end if;
  end if;
  return result;
end $$;
create or replace function public.family_room_set_done(p_space uuid,p_id uuid,p_done boolean,p_version integer)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.family_space_access(p_space,auth.uid()) then raise exception 'ACCESS_DENIED'; end if;
  update public.family_room_items i set payload=jsonb_set(i.payload,'{done}',to_jsonb(p_done)),version=i.version+1
    where i.space_id=p_space and i.id=p_id and i.kind='entry' and i.payload->>'type'='plan' and i.version=p_version
    and (i.author_id=auth.uid() or exists (select 1 from public.family_room_items role where role.space_id=p_space
      and role.kind='role' and role.id::text=i.payload->>'ownerId' and role.linked_user=auth.uid()));
  if not found then raise exception 'ITEM_CHANGED_OR_FORBIDDEN'; end if;
end $$;
create or replace function public.family_room_chronicle()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',i.id,'space',s.id,'branch',s.name,'data',i.payload,'recordedAt',i.created_at,
    'author',coalesce((select nullif(profile.nickname,'') from public.memory_profiles profile where profile.user_id=i.author_id),'家庭成员'),
    'people',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.payload->>'title','photo',r.payload->>'photo'))
      from public.family_room_items r where r.space_id=i.space_id and r.kind='role'
        and (r.id::text=i.payload->>'narratorId' or coalesce(i.payload->'people','[]'::jsonb) ? r.id::text)),'[]'::jsonb),
    'additions',coalesce((select jsonb_agg(jsonb_build_object('data',a.payload,'recordedAt',a.created_at,
      'author',coalesce((select nullif(profile.nickname,'') from public.memory_profiles profile where profile.user_id=a.author_id),'家庭成员'))
      order by a.created_at) from public.family_room_items a where a.space_id=i.space_id
      and a.payload->>'chronicleParentId'=i.id::text),'[]'::jsonb)
  ) order by i.created_at),'[]'::jsonb)
  from public.family_room_items i join public.family_spaces s on s.id=i.space_id
  where i.kind in ('photo','story','entry') and nullif(i.payload->>'chronicleTime','') is not null
    and public.family_space_access(s.id,auth.uid())
$$;

create or replace function public.family_room_claim(p_space uuid,p_role uuid,p_action text)
returns void language plpgsql security definer set search_path='' as $$
declare owner uuid; member uuid := auth.uid();
begin
  select owner_id into owner from public.family_spaces where id=p_space and kind='family';
  if owner is null or not public.family_space_access(p_space,member) then raise exception 'ACCESS_DENIED'; end if;
  if p_action='request' then
    update public.family_room_items set claimant=member
      where id=p_role and space_id=p_space and kind='role' and linked_user is null and claimant is null;
  elsif p_action='cancel' then
    update public.family_room_items set claimant=null where id=p_role and space_id=p_space and claimant=member;
  elsif owner=member and p_action in ('approve','reject') then
    update public.family_room_items set linked_user=case when p_action='approve' then claimant else null end,claimant=null
      where id=p_role and space_id=p_space and kind='role' and linked_user is null and claimant is not null
      and (p_action='reject' or public.family_space_access(p_space,claimant));
  else raise exception 'ACCESS_DENIED'; end if;
  if not found then raise exception 'CLAIM_NOT_AVAILABLE'; end if;
end $$;
revoke execute on function public.family_room_read(uuid),public.family_room_save(uuid,uuid,text,jsonb,integer),
  public.family_room_claim(uuid,uuid,text) from public,anon;
grant execute on function public.family_room_read(uuid),public.family_room_save(uuid,uuid,text,jsonb,integer),
  public.family_room_claim(uuid,uuid,text) to authenticated;
revoke execute on function public.family_room_set_done(uuid,uuid,boolean,integer) from public,anon;
grant execute on function public.family_room_set_done(uuid,uuid,boolean,integer) to authenticated;
revoke execute on function public.family_room_chronicle() from public,anon;
grant execute on function public.family_room_chronicle() to authenticated;
commit;
