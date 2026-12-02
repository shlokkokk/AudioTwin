-- Explicit grants when "Grant API access to new tables automatically" is disabled
grant usage on schema public to anon, authenticated, service_role;

grant select on public.cities to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.contacts to authenticated;
grant select, insert, update, delete on public.connections to authenticated;
grant select, insert, update, delete on public.saved_searches to authenticated;
grant select, insert, update, delete on public.reports to authenticated;
grant select, insert, update, delete on public.search_log to authenticated;

grant all on all tables in schema public to service_role;

grant execute on function public.search_profiles to authenticated;
grant execute on function public.get_public_stats to anon, authenticated;
