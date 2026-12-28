-- Tighten EXECUTE privileges flagged by Supabase Security Advisor (lints 0028 & 0029).
-- Trigger functions should never be callable directly via PostgREST RPC.

revoke all on function public.protect_profile_verification() from public, anon, authenticated;
revoke all on function public.protect_rejected_content() from public, anon, authenticated;

-- is_admin() is only needed inside authenticated RLS policies, never by anon.
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
