begin;
create table if not exists public.bookstore_publications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  source_id text not null,
  audience text not null check (audience in ('public','person','family','clan')),
  space_id uuid references public.family_spaces(id) on delete cascade,
  recipient_id uuid references auth.users(id) on delete cascade,
  content jsonb not null check (jsonb_typeof(content)='object' and octet_length(content::text)<=6000000),
  published_at timestamptz not null default now(),
  unique(owner_id,source_id),
  check (
    (audience='public' and space_id is null and recipient_id is null) or
    (audience='person' and space_id is not null and recipient_id is not null) or
    (audience in ('family','clan') and space_id is not null and recipient_id is null)
  )
);
create table if not exists public.bookstore_additions (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.bookstore_publications(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  content jsonb not null check (jsonb_typeof(content)='object' and octet_length(content::text)<=6000000),
  recorded_at timestamptz not null default now()
);
alter table public.bookstore_publications enable row level security;
alter table public.bookstore_additions enable row level security;
revoke all on public.bookstore_publications,public.bookstore_additions from public,anon,authenticated;
create table if not exists public.bookstore_person_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  space_id uuid not null references public.family_spaces(id) on delete cascade,
  person_id text not null,
  person_name text not null,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  unique(owner_id,person_id),
  check (owner_id<>recipient_id)
);
alter table public.bookstore_person_links enable row level security;
revoke all on public.bookstore_person_links from public,anon,authenticated;

create or replace function public.bookstore_invite_person(p_person text,p_space uuid,p_recipient uuid)
returns void language plpgsql security definer set search_path='' as $$
declare person jsonb; viewer uuid := auth.uid();
begin
  if viewer is null or p_recipient is null or p_recipient=viewer or not public.family_direct_access(p_space,viewer)
    or not public.family_direct_access(p_space,p_recipient) then raise exception 'INVALID_AUDIENCE'; end if;
  select item into person from public.memory_collections c cross join lateral jsonb_array_elements(c.data) item
    where c.user_id=viewer and c.kind='families' and item->>'kind'='person' and item->>'id'=p_person;
  if person is null then raise exception 'PERSON_NOT_FOUND'; end if;
  insert into public.bookstore_person_links(owner_id,recipient_id,space_id,person_id,person_name)
    values(viewer,p_recipient,p_space,p_person,person->>'name')
    on conflict(owner_id,person_id) do update set recipient_id=excluded.recipient_id,
      space_id=excluded.space_id,person_name=excluded.person_name,status='pending'
      where public.bookstore_person_links.status<>'accepted';
  if not found then raise exception 'PERSON_ALREADY_LINKED'; end if;
end $$;
create or replace function public.bookstore_list_person_links()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'name',l.person_name,'status',l.status,
    'incoming',l.recipient_id=auth.uid(),'personId',case when l.owner_id=auth.uid() then l.person_id end,
    'personKey',case when l.status='accepted' then md5(l.owner_id::text || ':' || l.person_id) end)),'[]'::jsonb)
  from public.bookstore_person_links l
  where (l.owner_id=auth.uid() or l.recipient_id=auth.uid())
    and public.family_direct_access(l.space_id,l.owner_id) and public.family_direct_access(l.space_id,l.recipient_id)
$$;
create or replace function public.bookstore_answer_person_link(p_id uuid,p_accept boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  update public.bookstore_person_links l set status=case when p_accept then 'accepted' else 'declined' end
    where l.id=p_id and l.recipient_id=auth.uid() and l.status='pending'
      and public.family_direct_access(l.space_id,l.owner_id) and public.family_direct_access(l.space_id,l.recipient_id);
  if not found then raise exception 'ACCESS_DENIED'; end if;
end $$;
revoke execute on function public.bookstore_invite_person(text,uuid,uuid),public.bookstore_list_person_links(),
  public.bookstore_answer_person_link(uuid,boolean) from public,anon;
grant execute on function public.bookstore_invite_person(text,uuid,uuid),public.bookstore_list_person_links(),
  public.bookstore_answer_person_link(uuid,boolean) to authenticated;

create or replace function public.bookstore_can_read(p public.bookstore_publications)
returns boolean language sql stable security definer set search_path='' as $$
  select p.audience='public' or p.owner_id=auth.uid() or
    (p.audience='person' and p.recipient_id=auth.uid()
      and public.family_direct_access(p.space_id,auth.uid())
      and public.family_direct_access(p.space_id,p.owner_id)) or
    (p.audience in ('family','clan')
      and public.family_space_access(p.space_id,auth.uid())
      and public.family_space_access(p.space_id,p.owner_id))
$$;

create or replace function public.bookstore_share_targets()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'spaces',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'kind',s.kind) order by s.name)
      from public.family_spaces s where public.family_space_access(s.id,auth.uid())), '[]'::jsonb),
    'people',coalesce((select jsonb_agg(jsonb_build_object('id',m.member_id,'space',s.id,'name',
      coalesce(nullif(m.label,''),nullif(profile.nickname,''),'家庭创建者'),'group',s.name) order by s.name,m.label)
      from public.family_spaces s cross join lateral (
        select s.owner_id as member_id, ''::text as label
        union all select r.requester_id,r.label from public.family_space_requests r
          where r.space_id=s.id and r.state='approved' and r.source_family_id is null
      ) m left join public.memory_profiles profile on profile.user_id=m.member_id
      where m.member_id<>auth.uid() and public.family_direct_access(s.id,auth.uid())), '[]'::jsonb)
  )
$$;

-- Save the private original and its selected publication in the same transaction.
create or replace function public.bookstore_save_memory(
  p_data jsonb,p_version bigint,p_id text,p_audience text,p_space uuid,p_recipient uuid)
returns bigint language plpgsql security definer set search_path='' as $$
declare source jsonb; shared jsonb; result bigint; viewer uuid := auth.uid();
begin
  if viewer is null then raise exception 'LOGIN_REQUIRED'; end if;
  select item into source from jsonb_array_elements(p_data) item where item->>'id'=p_id;
  if source is null or p_audience is null or p_audience not in ('private','public','person','family','clan') then
    raise exception 'INVALID_MEMORY';
  end if;
  if p_audience='person' then
    if p_recipient is null or p_recipient=viewer or not public.family_direct_access(p_space,viewer)
      or not public.family_direct_access(p_space,p_recipient) then raise exception 'INVALID_AUDIENCE'; end if;
  elsif p_audience in ('family','clan') then
    if not exists(select 1 from public.family_spaces s where s.id=p_space and s.kind=p_audience)
      or not public.family_space_access(p_space,viewer) then raise exception 'INVALID_AUDIENCE'; end if;
    p_recipient := null;
  else
    p_space := null; p_recipient := null;
  end if;
  result := public.save_memory_collection('memories',p_data,p_version);
  -- Withdrawals and changes of readership remove supplements written for the earlier audience.
  delete from public.bookstore_publications p where p.owner_id=viewer and p.source_id=p_id and
    (p_audience='private' or (p.audience,p.space_id,p.recipient_id) is distinct from (p_audience,p_space,p_recipient));
  if p_audience<>'private' then
    shared := jsonb_build_object('title',source->>'title','body',source->>'body','year',source->>'year',
      'timeLabel',source->>'timeLabel','chronicleTime',source->>'chronicleTime','place',source->>'place','narrator',source->>'narrator',
      'scribe',source->>'scribe','personLabel',source->>'personLabel','category',source->>'category',
      'personKey',case when nullif(source->>'personId','') is not null then md5(viewer::text || ':' || (source->>'personId')) end,
      'photo',source->>'photo','audio',source->>'audio','recordedAt',source->>'recordedAt');
    insert into public.bookstore_publications(owner_id,source_id,audience,space_id,recipient_id,content)
      values(viewer,p_id,p_audience,p_space,p_recipient,shared)
      on conflict(owner_id,source_id) do update set content=excluded.content;
  end if;
  return result;
end $$;

create or replace function public.bookstore_remove_deleted_publications()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.kind='memories' then
    if tg_op='DELETE' then
      delete from public.bookstore_publications where owner_id=old.user_id;
    else
      delete from public.bookstore_publications p where p.owner_id=old.user_id and
        not exists(select 1 from jsonb_array_elements(new.data) item where item->>'id'=p.source_id);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists bookstore_remove_deleted_publications on public.memory_collections;
create trigger bookstore_remove_deleted_publications after update of data or delete on public.memory_collections
for each row execute function public.bookstore_remove_deleted_publications();

create or replace function public.bookstore_read_feed(p_layer text,p_offset integer default 0,p_space uuid default null,p_person text default null)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(feed) order by feed.published_at desc,feed.id), '[]'::jsonb) from (
    select p.id,p.content,p.audience,p.published_at,p.owner_id=auth.uid() as own,
      case when p.owner_id=auth.uid() then p.source_id end as source_id,s.name as space_name
    from public.bookstore_publications p left join public.family_spaces s on s.id=p.space_id
    where public.bookstore_can_read(p) and
      (p_layer='all' or (p_layer='inbox' and p.audience<>'public' and p.owner_id<>auth.uid()) or p_layer=p.audience
        or (p_layer='chronicle' and (p.audience='clan' or
          (p.audience in ('family','person') and nullif(p.content->>'chronicleTime','') is not null))))
      and (p_space is null or p.space_id=p_space)
      and (p_person is null or p.content->>'personKey'=p_person)
    order by p.published_at desc,p.id
    limit 12 offset greatest(0,coalesce(p_offset,0))
  ) feed
$$;
create or replace function public.bookstore_read_additions(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('content',a.content,'recordedAt',a.recorded_at) order by a.recorded_at),'[]'::jsonb)
  from public.bookstore_additions a join public.bookstore_publications p on p.id=a.publication_id
  where p.id=p_id and public.bookstore_can_read(p)
$$;
create or replace function public.bookstore_read_story(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'content',p.content,'audience',p.audience,'own',p.owner_id=auth.uid())
  from public.bookstore_publications p where p.id=p_id and public.bookstore_can_read(p)
$$;
create or replace function public.bookstore_add_to_event(p_id uuid,p_content jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare parent public.bookstore_publications;
begin
  select * into parent from public.bookstore_publications where id=p_id for share;
  if auth.uid() is null or not found or parent.audience='public' or not public.bookstore_can_read(parent) then
    raise exception 'ACCESS_DENIED';
  end if;
  insert into public.bookstore_additions(publication_id,author_id,content) values(p_id,auth.uid(),p_content);
end $$;
revoke execute on function public.bookstore_can_read(public.bookstore_publications),public.bookstore_remove_deleted_publications() from public,anon,authenticated;
revoke execute on function public.bookstore_share_targets(),public.bookstore_save_memory(jsonb,bigint,text,text,uuid,uuid),
  public.bookstore_add_to_event(uuid,jsonb),public.bookstore_read_feed(text,integer,uuid,text),public.bookstore_read_additions(uuid),public.bookstore_read_story(uuid) from public,anon;
grant execute on function public.bookstore_share_targets(),public.bookstore_save_memory(jsonb,bigint,text,text,uuid,uuid),
  public.bookstore_add_to_event(uuid,jsonb) to authenticated;
grant execute on function public.bookstore_read_feed(text,integer,uuid,text),public.bookstore_read_additions(uuid),public.bookstore_read_story(uuid) to anon,authenticated;
commit;
