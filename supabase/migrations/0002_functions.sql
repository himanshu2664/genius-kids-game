-- Game functions. Each checks who is calling, so the browser can never write points or items directly.

alter table public.children add column failed_logins int not null default 0, add column locked_until timestamptz;

-- ---------- Helpers ----------
create or replace function public.gen_code(len int) returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 32), 1), '')
  from (select extensions.gen_random_bytes(len) b) x, generate_series(0, len - 1) i
$$;

create or replace function public.is_anon() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.adults where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.adults where id = auth.uid()), false)
$$;

-- True when this device may play as (or manage) the child.
create or replace function public.can_act_as(p_child uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.children c where c.id = p_child and c.parent_id = auth.uid())
      or exists (select 1 from public.child_sessions s where s.auth_uid = auth.uid() and s.child_id = p_child and s.expires_at > now())
      or exists (select 1 from public.class_members m join public.classes k on k.id = m.class_id
                 where m.child_id = p_child and k.teacher_id = auth.uid())
$$;

create or replace function public.assert_child(p_child uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.can_act_as(p_child) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end $$;

-- True when the caller manages the child as a parent or teacher (not just plays as them).
create or replace function public.manages_child(p_child uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.children c where c.id = p_child and c.parent_id = auth.uid())
      or exists (select 1 from public.class_members m join public.classes k on k.id = m.class_id
                 where m.child_id = p_child and k.teacher_id = auth.uid())
$$;

create or replace function public.balance_of(p_child uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(amount), 0)::int from public.points_ledger where child_id = p_child
$$;

create or replace function public.stars_for(p_total int, p_first int) returns int
language sql immutable set search_path = '' as $$
  select case when p_total = 0 then 1
              when p_first::numeric / p_total >= 0.8 then 3
              when p_first::numeric / p_total >= 0.5 then 2
              else 1 end
$$;

-- Same formula as client/src/core/points.ts classPoints().
create or replace function public.class_points(p_total int, p_first int, p_replay boolean) returns int
language sql immutable set search_path = '' as $$
  select case when p_replay then ceil((20 + public.stars_for(p_total, p_first) * 10 + p_first * 2) / 2.0)::int
              else 20 + public.stars_for(p_total, p_first) * 10 + p_first * 2 end
$$;

create or replace function public.pick_house() returns text
language sql volatile security definer set search_path = '' as $$
  select h from unnest(array['comet', 'coral', 'ember', 'grove']) h
  left join public.children c on c.house = h
  group by h order by count(c.id), random() limit 1
$$;

create or replace function public.valid_pics(p text) returns boolean
language sql immutable set search_path = '' as $$
  select p ~ '^(cat|dog|sun|moon|star|tree|fish|car|apple)(-(cat|dog|sun|moon|star|tree|fish|car|apple)){2}$'
$$;

-- ---------- Adults ----------
create or replace function public.redeem_beta_code(p_code text, p_role text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.beta_codes;
begin
  if auth.uid() is null or public.is_anon() then raise exception 'sign in first' using errcode = '42501'; end if;
  if exists (select 1 from public.adults where id = auth.uid()) then
    return (select jsonb_build_object('role', role, 'is_admin', is_admin) from public.adults where id = auth.uid());
  end if;
  if p_role not in ('parent', 'teacher') then raise exception 'bad role'; end if;
  select * into v from public.beta_codes where code = upper(trim(p_code)) for update;
  if not found or v.uses >= v.max_uses or (v.expires_at is not null and v.expires_at < now()) then
    raise exception 'invite code not valid' using errcode = 'P0001';
  end if;
  update public.beta_codes set uses = uses + 1 where code = v.code;
  insert into public.adults (id, role, is_admin) values (auth.uid(), p_role, v.grants_admin);
  return jsonb_build_object('role', p_role, 'is_admin', v.grants_admin);
end $$;

create or replace function public.create_child(p_nickname text, p_tier text, p_look jsonb, p_pics text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if public.my_role() is distinct from 'parent' then raise exception 'parents only' using errcode = '42501'; end if;
  if (select count(*) from public.children where parent_id = auth.uid()) >= 6 then raise exception 'too many children'; end if;
  if p_pics is not null and not public.valid_pics(p_pics) then raise exception 'bad picture password'; end if;
  insert into public.children (parent_id, nickname, tier, look, house, pic_hash)
  values (auth.uid(), p_nickname, p_tier, coalesce(p_look, '{}'), public.pick_house(),
          case when p_pics is null then null else extensions.crypt(p_pics, extensions.gen_salt('bf')) end)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.update_child(p_child uuid, p_tier text, p_pics text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.manages_child(p_child) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_pics is not null and not public.valid_pics(p_pics) then raise exception 'bad picture password'; end if;
  update public.children set
    tier = coalesce(p_tier, tier),
    pic_hash = case when p_pics is null then pic_hash else extensions.crypt(p_pics, extensions.gen_salt('bf')) end,
    failed_logins = 0, locked_until = null
  where id = p_child;
end $$;

create or replace function public.set_child_limits(p_child uuid, p_minutes int, p_bedtime time, p_wake time) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.children where id = p_child and parent_id = auth.uid()) then
    raise exception 'parents only' using errcode = '42501';
  end if;
  update public.children set daily_minutes = p_minutes, bedtime = p_bedtime, wake_time = p_wake where id = p_child;
end $$;

create or replace function public.delete_child(p_child uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.manages_child(p_child) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.children where id = p_child;
end $$;

-- ---------- Classes ----------
create or replace function public.create_class(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_code text; v_id uuid;
begin
  if public.my_role() is distinct from 'teacher' then raise exception 'teachers only' using errcode = '42501'; end if;
  if (select count(*) from public.classes where teacher_id = auth.uid()) >= 10 then raise exception 'too many classes'; end if;
  loop
    v_code := public.gen_code(6);
    exit when not exists (select 1 from public.classes where code = v_code);
  end loop;
  insert into public.classes (teacher_id, name, code) values (auth.uid(), p_name, v_code) returning id into v_id;
  insert into public.rooms (code, kind, class_id, expires_at) values ('C' || v_code, 'class', v_id, now() + interval '50 years');
  return jsonb_build_object('id', v_id, 'code', v_code);
end $$;

create or replace function public.add_class_child(p_class uuid, p_nickname text, p_tier text, p_look jsonb, p_pics text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.classes where id = p_class and teacher_id = auth.uid()) then
    raise exception 'not your class' using errcode = '42501';
  end if;
  if (select count(*) from public.class_members where class_id = p_class) >= 40 then raise exception 'class is full'; end if;
  if not public.valid_pics(p_pics) then raise exception 'bad picture password'; end if;
  insert into public.children (nickname, tier, look, house, pic_hash)
  values (p_nickname, p_tier, coalesce(p_look, '{}'), public.pick_house(), extensions.crypt(p_pics, extensions.gen_salt('bf')))
  returning id into v_id;
  insert into public.class_members values (p_class, v_id);
  return v_id;
end $$;

create or replace function public.set_class_subject(p_class uuid, p_subject text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.classes set today_subject = p_subject where id = p_class and teacher_id = auth.uid();
  if not found then raise exception 'not your class' using errcode = '42501'; end if;
end $$;

create or replace function public.class_roster(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nickname', c.nickname, 'look', c.look) order by c.nickname), '[]')
  from public.classes k join public.class_members m on m.class_id = k.id join public.children c on c.id = m.child_id
  where k.code = upper(trim(p_code)) and auth.uid() is not null
$$;

-- A child unlocks a school device with the class code and their three-picture password.
create or replace function public.class_login(p_code text, p_child uuid, p_pics text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v public.children;
begin
  if auth.uid() is null then raise exception 'sign in first' using errcode = '42501'; end if;
  select c.* into v from public.children c
    join public.class_members m on m.child_id = c.id join public.classes k on k.id = m.class_id
    where c.id = p_child and k.code = upper(trim(p_code)) for update of c;
  if not found then return false; end if;
  if v.locked_until is not null and v.locked_until > now() then raise exception 'locked, ask your teacher' using errcode = 'P0001'; end if;
  if v.pic_hash is null or v.pic_hash <> extensions.crypt(p_pics, v.pic_hash) then
    update public.children set failed_logins = failed_logins + 1,
      locked_until = case when failed_logins + 1 >= 5 then now() + interval '10 minutes' else null end
      where id = p_child;
    return false;
  end if;
  update public.children set failed_logins = 0, locked_until = null where id = p_child;
  insert into public.child_sessions values (auth.uid(), p_child, now() + interval '8 hours')
    on conflict (auth_uid) do update set child_id = excluded.child_id, expires_at = excluded.expires_at;
  return true;
end $$;

create or replace function public.end_child_session() returns void
language sql security definer set search_path = '' as $$
  delete from public.child_sessions where auth_uid = auth.uid()
$$;

-- ---------- Playing ----------
create or replace function public.child_state(p_child uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v public.children; v_class public.classes;
begin
  perform public.assert_child(p_child);
  select * into v from public.children where id = p_child;
  select k.* into v_class from public.classes k join public.class_members m on m.class_id = k.id where m.child_id = p_child limit 1;
  return jsonb_build_object(
    'id', v.id, 'nickname', v.nickname, 'tier', v.tier, 'look', v.look, 'outfit', v.outfit, 'decor', v.decor, 'house', v.house,
    'balance', public.balance_of(p_child),
    'inventory', coalesce((select jsonb_agg(item_id) from public.inventory where child_id = p_child), '[]'),
    'starsToday', coalesce((select jsonb_agg(star_id) from public.stars_found where child_id = p_child and day = current_date), '[]'),
    'resultsToday', coalesce((select jsonb_agg(jsonb_build_object('activity', activity, 'stars', stars)) from public.class_results
                              where child_id = p_child and created_at >= current_date), '[]'),
    'bestStars', coalesce((select jsonb_object_agg(activity, s) from (select activity, max(stars) s from public.class_results where child_id = p_child group by activity) b), '{}'),
    'minutesToday', coalesce((select minutes from public.play_time where child_id = p_child and day = current_date), 0),
    'dailyMinutes', v.daily_minutes, 'bedtime', v.bedtime, 'wakeTime', v.wake_time,
    'classCode', v_class.code, 'todaySubject', coalesce(v_class.today_subject, 'science'),
    'redeemedInvite', exists (select 1 from public.invites where redeemed_by = p_child)
  );
end $$;

create or replace function public.complete_class(p_child uuid, p_activity text, p_total int, p_first int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_replay boolean; v_points int; v_stars int; v_today int; v_inv public.invites;
begin
  perform public.assert_child(p_child);
  if p_activity not in ('pizza-cafe', 'potion-lab', 'word-bridge', 'robot-paths', 'star-challenge', 'rocket-fuel', 'reef-rescue')
     or p_total not between 3 and 10 or p_first not between 0 and p_total then
    raise exception 'bad result';
  end if;
  perform 1 from public.children where id = p_child for update;
  v_replay := exists (select 1 from public.class_results where child_id = p_child and activity = p_activity and created_at >= current_date);
  select count(*) into v_today from public.class_results where child_id = p_child and created_at >= current_date;
  v_stars := public.stars_for(p_total, p_first);
  v_points := case when v_today >= 15 then 0 else public.class_points(p_total, p_first, v_replay) end;
  insert into public.class_results (child_id, activity, stars, total, first_try, points) values (p_child, p_activity, v_stars, p_total, p_first, v_points);
  if v_points > 0 then
    insert into public.points_ledger (child_id, amount, reason) values (p_child, v_points, p_activity || case when v_replay then '-replay' else '' end);
  end if;
  -- Bring-a-friend reward: both friends get the friendship scarf after the new friend's first class.
  select * into v_inv from public.invites where redeemed_by = p_child and not rewarded for update;
  if found then
    update public.invites set rewarded = true where code = v_inv.code;
    insert into public.inventory (child_id, item_id) values (p_child, 'friend-scarf'), (v_inv.from_child, 'friend-scarf') on conflict do nothing;
  end if;
  return jsonb_build_object('stars', v_stars, 'points', v_points, 'replay', v_replay, 'balance', public.balance_of(p_child));
end $$;

create or replace function public.collect_star(p_child uuid, p_star text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_count int; v_points int := 0;
begin
  perform public.assert_child(p_child);
  if p_star !~ '^[a-z0-9-]{2,24}$' then raise exception 'bad star'; end if;
  perform 1 from public.children where id = p_child for update;
  select count(*) into v_count from public.stars_found where child_id = p_child and day = current_date;
  if v_count >= 8 then return jsonb_build_object('points', 0, 'found', v_count); end if;
  insert into public.stars_found (child_id, star_id) values (p_child, p_star) on conflict do nothing;
  if found then
    v_points := 5;
    insert into public.points_ledger (child_id, amount, reason) values (p_child, 5, 'star-' || p_star);
    if v_count + 1 = 5 then
      v_points := v_points + 25;
      insert into public.points_ledger (child_id, amount, reason) values (p_child, 25, 'all-stars');
    end if;
    v_count := v_count + 1;
  end if;
  return jsonb_build_object('points', v_points, 'found', v_count, 'balance', public.balance_of(p_child));
end $$;

create or replace function public.buy_item(p_child uuid, p_item text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_item public.shop_items; v_bal int;
begin
  perform public.assert_child(p_child);
  perform 1 from public.children where id = p_child for update;
  select * into v_item from public.shop_items where id = p_item;
  if not found or v_item.reward_only then raise exception 'not for sale'; end if;
  if exists (select 1 from public.inventory where child_id = p_child and item_id = p_item) then raise exception 'already yours'; end if;
  v_bal := public.balance_of(p_child);
  if v_bal < v_item.price then raise exception 'not enough points' using errcode = 'P0001'; end if;
  insert into public.inventory (child_id, item_id) values (p_child, p_item);
  if v_item.price > 0 then
    insert into public.points_ledger (child_id, amount, reason) values (p_child, -v_item.price, 'buy-' || p_item);
  end if;
  return jsonb_build_object('balance', v_bal - v_item.price);
end $$;

-- Wear items and decorate: only items the child owns can be used.
create or replace function public.equip(p_child uuid, p_outfit jsonb, p_decor jsonb, p_look jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id text;
begin
  perform public.assert_child(p_child);
  for v_id in select value #>> '{}' from jsonb_each(coalesce(p_outfit, '{}')) union all select value #>> '{}' from jsonb_each(coalesce(p_decor, '{}')) loop
    if v_id is not null and not exists (select 1 from public.inventory where child_id = p_child and item_id = v_id) then
      raise exception 'item not owned';
    end if;
  end loop;
  update public.children set outfit = coalesce(p_outfit, outfit), decor = coalesce(p_decor, decor), look = coalesce(p_look, look) where id = p_child;
end $$;

-- Called about once a minute while playing; counts play time for parents' limits.
create or replace function public.heartbeat(p_child uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.children; v_min int;
begin
  perform public.assert_child(p_child);
  select * into v from public.children where id = p_child for update;
  if v.last_beat is null or now() - v.last_beat >= interval '50 seconds' then
    insert into public.play_time (child_id) values (p_child) on conflict do nothing;
    update public.play_time set minutes = minutes + 1 where child_id = p_child and day = current_date;
    update public.children set last_beat = now() where id = p_child;
  end if;
  select minutes into v_min from public.play_time where child_id = p_child and day = current_date;
  return jsonb_build_object('minutesToday', coalesce(v_min, 0), 'dailyMinutes', v.daily_minutes, 'bedtime', v.bedtime, 'wakeTime', v.wake_time,
    'overLimit', v.daily_minutes is not null and coalesce(v_min, 0) >= v.daily_minutes);
end $$;

-- ---------- Rooms (multiplayer) ----------
create or replace function public.create_room(p_child uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  perform public.assert_child(p_child);
  loop
    v_code := 'P' || public.gen_code(5);
    exit when not exists (select 1 from public.rooms where code = v_code);
  end loop;
  insert into public.rooms (code, kind, created_by, expires_at) values (v_code, 'playdate', p_child, now() + interval '3 hours');
  insert into public.room_access (auth_uid, room_code, child_id) values (auth.uid(), v_code, p_child);
  return v_code;
end $$;

create or replace function public.join_room(p_code text, p_child uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_room public.rooms; v_count int; v_other uuid;
begin
  perform public.assert_child(p_child);
  select * into v_room from public.rooms where code = upper(trim(p_code)) for update;
  if not found or v_room.expires_at < now() then raise exception 'room code not found' using errcode = 'P0001'; end if;
  if v_room.kind = 'class' and not exists (select 1 from public.class_members where class_id = v_room.class_id and child_id = p_child) then
    raise exception 'not in this class' using errcode = '42501';
  end if;
  if exists (select 1 from public.room_access a join public.blocks b
             on (b.child_id = a.child_id and b.blocked_id = p_child) or (b.child_id = p_child and b.blocked_id = a.child_id)
             where a.room_code = v_room.code) then
    raise exception 'cannot join this room' using errcode = 'P0001';
  end if;
  -- Rooms hold 6 players. Class rooms count only players seen in the last 20 minutes (clients re-join every 10).
  select count(distinct child_id) into v_count from public.room_access
    where room_code = v_room.code and child_id <> p_child
      and joined_at > now() - case when v_room.kind = 'class' then interval '20 minutes' else interval '3 hours' end;
  if v_count >= 5 then raise exception 'room is full' using errcode = 'P0001'; end if;
  insert into public.room_access (auth_uid, room_code, child_id) values (auth.uid(), v_room.code, p_child)
    on conflict (auth_uid, room_code) do update set child_id = excluded.child_id, joined_at = now();
  if v_room.kind = 'playdate' then
    for v_other in select distinct child_id from public.room_access where room_code = v_room.code and child_id <> p_child loop
      insert into public.friends (child_a, child_b) values (least(v_other, p_child), greatest(v_other, p_child)) on conflict do nothing;
    end loop;
  end if;
  return jsonb_build_object('code', v_room.code, 'kind', v_room.kind, 'max', 6);
end $$;

-- Used by Realtime policies: may this user use the channel "room:<code>"?
create or replace function public.has_room_access(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.room_access a join public.rooms r on r.code = a.room_code
                 where a.auth_uid = auth.uid() and 'room:' || a.room_code = p_topic and r.expires_at > now())
$$;

create policy "room members receive" on realtime.messages for select to authenticated
  using (public.has_room_access((select realtime.topic())) and realtime.messages.extension in ('broadcast', 'presence'));
create policy "room members send" on realtime.messages for insert to authenticated
  with check (public.has_room_access((select realtime.topic())) and realtime.messages.extension in ('broadcast', 'presence'));

-- ---------- Safety ----------
create or replace function public.report_player(p_child uuid, p_reported uuid, p_room text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_child(p_child);
  if not exists (select 1 from public.room_access where room_code = p_room and child_id = p_reported) then raise exception 'not in that room'; end if;
  insert into public.reports (reporter_id, reported_id, room_code, reason) values (p_child, p_reported, p_room, p_reason);
  insert into public.blocks values (p_child, p_reported) on conflict do nothing;
end $$;

create or replace function public.block_player(p_child uuid, p_blocked uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.assert_child(p_child);
  insert into public.blocks values (p_child, p_blocked) on conflict do nothing;
end $$;

create or replace function public.unblock_player(p_child uuid, p_blocked uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.manages_child(p_child) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.blocks where child_id = p_child and blocked_id = p_blocked;
end $$;

-- ---------- Houses, stats, friends ----------
create or replace function public.house_cup() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(h, coalesce(t, 0)) from unnest(array['comet', 'coral', 'ember', 'grove']) h
  left join (select c.house, sum(l.amount) t from public.points_ledger l join public.children c on c.id = l.child_id
             where l.amount > 0 and l.created_at >= date_trunc('week', now()) group by c.house) s on s.house = h
$$;

create or replace function public.log_stat(p_kind text, p_activity text, p_tier text, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or pg_column_size(p_data) > 2000 or p_kind !~ '^[a-z-]{2,30}$' then return; end if;
  insert into public.stats_events (kind, activity, tier, data) values (p_kind, p_activity, p_tier, coalesce(p_data, '{}'));
end $$;

create or replace function public.create_invite(p_child uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not public.manages_child(p_child) then raise exception 'parents only' using errcode = '42501'; end if;
  if (select count(*) from public.invites where from_child = p_child and redeemed_by is null) >= 5 then raise exception 'too many open invites'; end if;
  v_code := 'F' || public.gen_code(5);
  insert into public.invites (code, from_child) values (v_code, p_child);
  return v_code;
end $$;

create or replace function public.redeem_invite(p_code text, p_child uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.invites;
begin
  if not public.manages_child(p_child) then raise exception 'parents only' using errcode = '42501'; end if;
  if exists (select 1 from public.invites where redeemed_by = p_child) then raise exception 'already used an invite' using errcode = 'P0001'; end if;
  if exists (select 1 from public.class_results where child_id = p_child) then raise exception 'invites are for new players' using errcode = 'P0001'; end if;
  select * into v from public.invites where code = upper(trim(p_code)) for update;
  if not found or v.redeemed_by is not null or v.from_child = p_child then raise exception 'invite code not valid' using errcode = 'P0001'; end if;
  update public.invites set redeemed_by = p_child where code = v.code;
  insert into public.friends (child_a, child_b) values (least(v.from_child, p_child), greatest(v.from_child, p_child)) on conflict do nothing;
end $$;

-- ---------- Dashboards ----------
create or replace function public.child_summary(p_child uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'nickname', c.nickname, 'tier', c.tier, 'look', c.look, 'house', c.house,
    'balance', public.balance_of(c.id),
    'dailyMinutes', c.daily_minutes, 'bedtime', c.bedtime, 'wakeTime', c.wake_time, 'locked', c.locked_until > now(),
    'minutesWeek', coalesce((select sum(minutes) from public.play_time where child_id = c.id and day > current_date - 7), 0),
    'minutesToday', coalesce((select minutes from public.play_time where child_id = c.id and day = current_date), 0),
    'classesWeek', (select count(*) from public.class_results where child_id = c.id and created_at > now() - interval '7 days'),
    'starsWeek', coalesce((select sum(stars) from public.class_results where child_id = c.id and created_at > now() - interval '7 days'), 0),
    'bySubject', coalesce((select jsonb_object_agg(activity, jsonb_build_object('plays', n, 'avgFirstTry', r))
                            from (select activity, count(*) n, round(avg(first_try::numeric / total), 2) r from public.class_results
                                  where child_id = c.id and created_at > now() - interval '30 days' group by activity) s), '{}'),
    'lastPlayed', (select max(created_at) from public.class_results where child_id = c.id),
    'pendingCreations', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name)) from public.creations where child_id = c.id and not approved), '[]')
  ) from public.children c where c.id = p_child and public.manages_child(p_child)
$$;

create or replace function public.parent_overview() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.child_summary(id) order by created_at), '[]') from public.children where parent_id = auth.uid()
$$;

create or replace function public.teacher_classes() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'code', k.code, 'todaySubject', k.today_subject,
    'children', coalesce((select jsonb_agg(public.child_summary(m.child_id)) from public.class_members m where m.class_id = k.id), '[]'))
    order by k.created_at), '[]')
  from public.classes k where k.teacher_id = auth.uid()
$$;

-- ---------- Build Mode ----------
create or replace function public.save_creation(p_child uuid, p_id uuid, p_name text, p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public.assert_child(p_child);
  if pg_column_size(p_data) > 60000 then raise exception 'creation too big'; end if;
  if p_id is null then
    if (select count(*) from public.creations where child_id = p_child) >= 10 then raise exception 'too many creations' using errcode = 'P0001'; end if;
    insert into public.creations (child_id, name, data) values (p_child, p_name, p_data) returning id into v_id;
  else
    update public.creations set name = p_name, data = p_data, approved = false, updated_at = now()
      where id = p_id and child_id = p_child returning id into v_id;
    if v_id is null then raise exception 'not found'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.my_creations(p_child uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_child(p_child);
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'data', data, 'approved', approved, 'shareCode', share_code) order by updated_at desc)
                   from public.creations where child_id = p_child), '[]');
end $$;

create or replace function public.approve_creation(p_creation uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v public.creations; v_code text;
begin
  select * into v from public.creations where id = p_creation for update;
  if not found or not public.manages_child(v.child_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  v_code := coalesce(v.share_code, 'B' || public.gen_code(5));
  update public.creations set approved = true, share_code = v_code where id = p_creation;
  return v_code;
end $$;

create or replace function public.friend_creations(p_child uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_child(p_child);
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'data', k.data, 'by', c.nickname))
    from public.creations k join public.children c on c.id = k.child_id
    join public.friends f on (f.child_a = p_child and f.child_b = k.child_id) or (f.child_b = p_child and f.child_a = k.child_id)
    where k.approved
      and not exists (select 1 from public.blocks b where (b.child_id = p_child and b.blocked_id = k.child_id) or (b.child_id = k.child_id and b.blocked_id = p_child))), '[]');
end $$;

-- ---------- Season events ----------
create or replace function public.submit_race(p_child uuid, p_event text, p_ms int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_best int; v_new boolean;
begin
  perform public.assert_child(p_child);
  if not exists (select 1 from public.season_events where id = p_event and now() between starts_at and ends_at) then raise exception 'event not running'; end if;
  select min(ms) into v_best from public.race_times where child_id = p_child and event_id = p_event;
  insert into public.race_times (child_id, event_id, ms) values (p_child, p_event, p_ms);
  v_new := v_best is null or p_ms < v_best;
  if v_best is null then
    insert into public.points_ledger (child_id, amount, reason) values (p_child, 20, 'race-' || p_event);
    insert into public.inventory (child_id, item_id) values (p_child, 'sports-medal') on conflict do nothing;
  end if;
  return jsonb_build_object('best', least(coalesce(v_best, p_ms), p_ms), 'newBest', v_new, 'firstFinish', v_best is null, 'balance', public.balance_of(p_child));
end $$;

create or replace function public.race_board(p_child uuid, p_event text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_child(p_child);
  return coalesce((select jsonb_agg(jsonb_build_object('nickname', nickname, 'ms', ms, 'me', id = p_child) order by ms) from (
    select c.id, c.nickname, min(r.ms) ms from public.race_times r join public.children c on c.id = r.child_id
    where r.event_id = p_event and (c.id = p_child or exists (select 1 from public.friends f
      where (f.child_a = p_child and f.child_b = c.id) or (f.child_b = p_child and f.child_a = c.id)))
    group by c.id, c.nickname order by ms limit 10) t), '[]');
end $$;

-- ---------- Admin ----------
create or replace function public.admin_create_beta_code(p_max int, p_days int) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if not public.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  v_code := public.gen_code(8);
  insert into public.beta_codes (code, max_uses, expires_at) values (v_code, p_max, now() + make_interval(days => p_days));
  return v_code;
end $$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'reports', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'reason', r.reason, 'room', r.room_code, 'at', r.created_at,
                  'reporter', a.nickname, 'reported', b.nickname) order by r.created_at desc)
                from public.reports r left join public.children a on a.id = r.reporter_id left join public.children b on b.id = r.reported_id
                where r.status = 'open'), '[]'),
    'codes', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'uses', uses, 'max', max_uses, 'expires', expires_at) order by created_at desc)
                from public.beta_codes where not grants_admin), '[]'),
    'counts', jsonb_build_object('adults', (select count(*) from public.adults), 'children', (select count(*) from public.children),
                'classesPlayedWeek', (select count(*) from public.class_results where created_at > now() - interval '7 days')),
    'activities', coalesce((select jsonb_object_agg(activity, jsonb_build_object('plays', n, 'avgFirstTry', r)) from (
                select activity, count(*) n, round(avg((data ->> 'firstTry')::numeric / nullif((data ->> 'total')::numeric, 0)), 2) r
                from public.stats_events where kind = 'class-done' and created_at > now() - interval '30 days' group by activity) s), '{}'),
    'stuck', coalesce((select jsonb_agg(jsonb_build_object('activity', activity, 'tier', tier, 'question', data ->> 'kind', 'misses', n) order by n desc)
                from (select activity, tier, data, count(*) n from public.stats_events where kind = 'wrong-answer' and created_at > now() - interval '30 days'
                      group by activity, tier, data order by n desc limit 10) s), '[]')
  );
end $$;

create or replace function public.admin_resolve_report(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  update public.reports set status = 'resolved' where id = p_id;
end $$;

-- ---------- Permissions ----------
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- Internal helpers stay callable (policies and other functions use them) but expose nothing sensitive.
