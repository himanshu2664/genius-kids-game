-- Internal helpers are only for other functions, never the browser API.
-- (Functions that use them run as their owner, so they keep working.)
-- has_room_access and is_admin stay callable: the Realtime policy needs the first, and both only describe the caller.
revoke execute on function
  public.assert_child(uuid), public.balance_of(uuid), public.can_act_as(uuid), public.manages_child(uuid),
  public.my_role(), public.pick_house(), public.child_summary(uuid), public.gen_code(int),
  public.stars_for(int, int), public.class_points(int, int, boolean), public.valid_pics(text), public.is_anon()
from authenticated, anon, public;
