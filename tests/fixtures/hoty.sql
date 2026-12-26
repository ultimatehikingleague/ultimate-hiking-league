create role anon; create role authenticated; create schema auth;
create table auth.users(id int,email text,deleted_at timestamptz,banned_until timestamptz);
create table user_bans(email_hash text);
create table hikers(id int,display_name text,country text,claimed_profile boolean,claimed_by_user_id int,profile_status text);
create table records(id int,hiker_id int,event_master_id int,event_distance_id int,activity_date date,
verified boolean,record_status text,record_type text,record_source text,is_public boolean,distance_km numeric,time_text text,elevation_gain numeric);
create table events_master(id int,title text);
create table event_distances(id int,event_id int,distance_km numeric);
insert into auth.users select i,i||'@test.invalid',null,null from generate_series(1,4)i;
insert into hikers select i,chr(70-i),'DE',true,i,'active' from generate_series(1,5)i;
insert into events_master select i,'Trail '||i from generate_series(1,14)i;
insert into event_distances select i,i,150 from generate_series(1,14)i;
