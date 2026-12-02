-- Fix infinite recursion in connections INSERT policy using a security definer helper
create or replace function public.is_blocked_pair(p_a uuid, p_b uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.connections b
    where b.status = 'blocked'
      and (
        (b.requester_id = p_a and b.target_id = p_b)
        or (b.requester_id = p_b and b.target_id = p_a)
      )
  );
$$;

grant execute on function public.is_blocked_pair to authenticated;

drop policy if exists "Users can create connection requests from their own profile"
  on public.connections;

create policy "Users can create connection requests from their own profile"
  on public.connections for insert
  with check (
    exists (
      select 1 from public.profiles me
      where me.user_id = auth.uid() and me.id = connections.requester_id
    )
    and not public.is_blocked_pair(connections.requester_id, connections.target_id)
  );
