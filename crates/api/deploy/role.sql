-- Role aplikasi dengan hak sekecil mungkin (ADR 0060). Dijalankan sebagai neondb_owner SESUDAH migrasi:
--   PGOPTIONS="-c app.pw=<sandi acak>" psql -f role.sql   (sandi lewat env, tidak lewat argumen)
-- Role dibuat lewat SQL, bukan konsol Neon, supaya tidak ikut neon_superuser.
\set ON_ERROR_STOP on
do $$ begin
  if not exists (select from pg_roles where rolname = 'portofolio_api') then
    execute format('create role portofolio_api login connection limit 10 password %L', current_setting('app.pw'));
  else
    execute format('alter role portofolio_api password %L', current_setting('app.pw'));
  end if;
end $$;
revoke all on schema public from portofolio_api;
grant usage on schema bank, pengunjung to portofolio_api;
grant select, insert, update on bank.kode to portofolio_api;
grant select, insert, update, delete on bank.percobaan to portofolio_api;
grant select, insert, delete on pengunjung.garam to portofolio_api;
grant select, insert, delete on pengunjung.persetujuan to portofolio_api;
grant select, insert, delete on pengunjung.peristiwa to portofolio_api;
grant select, insert, update, delete on pengunjung.izubot_sesi, pengunjung.izubot_pesan, pengunjung.izubot_umpan,
  pengunjung.izubot_biaya, pengunjung.izubot_tolak to portofolio_api;
grant usage, select on all sequences in schema bank, pengunjung to portofolio_api; -- select untuk pg_dump cadangan
select r.rolname, r.rolsuper, r.rolcreaterole, r.rolcreatedb, pg_has_role('portofolio_api','neon_superuser','member') as neon_su from pg_roles r where rolname='portofolio_api';
