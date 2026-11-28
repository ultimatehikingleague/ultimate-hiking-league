begin;
select pg_catalog.pg_advisory_xact_lock(20261214,1);
lock table uhl_reviews_private.organizers,uhl_reviews_private.series,uhl_reviews_private.editions,uhl_reviews_private.reviews in share row exclusive mode;

create temporary table cleanup_identity(id bigint,slug text,name text) on commit drop;
insert into cleanup_identity values
(1,'hundert24','Megamarsch · hundert24 GmbH'),
(20,'calendar-de-bavostappers-zittaert-vzw-349','De Bavostappers Zittaert vzw'),
(25,'nord-marsch','Nord-Marsch Sportevents UG'),
(30,'calendar-tuffli-events-551','Tuffli Events'),
(37,'action-challenge','Action Challenge Ltd · Ultra Challenge'),
(46,'calendar-internationale-tweedaagse-blankenberge-vzw-518','Internationale Tweedaagse Blankenberge vzw'),
(48,'calendar-wsp-heverlee-leuven-vzw-343','WSP Heverlee-Leuven vzw'),
(62,'mountainman','MOUNTAINMAN GmbH'),
(64,'emti','E.M.T.I Extremwandern'),
(70,'calendar-internationationale-tweedaagse-van-blankenberge-vzw-517','Internationationale Tweedaagse van Blankenberge vzw'),
(71,'laufszene-events','Laufszene Events GmbH'),
(79,'quaelixfaktor','Quälixfaktor'),
(89,'calendar-hanske-de-krijger-oudenaarde-vzw-897','Hanske de Krijger Oudenaarde vzw'),
(93,'ieper-100km','100 km van Ieper vzw'),
(96,'schritt-fuer-schritt','Schritt für Schritt UG'),
(107,'calendar-xtrem-marsch-492','Xtrem Marsch'),
(110,'mammutmarsch','Mammutmarsch UG (haftungsbeschränkt)'),
(120,'calendar-flanderstrails-be-427','flanderstrails.be'),
(125,'club-bosdravers-eksel','W.S.V. De Bosdravers Eksel'),
(126,'dein-ostseeweg','Dein Ostseeweg GmbH'),
(143,'calendar-100-km-dodentocht-kadee-163','100 km Dodentocht – Kadee'),
(151,'jdxtrem','jdXtrem UG · Ultramarsch'),
(154,'calendar-100km-van-ieper-vzw-421','100km van Ieper vzw'),
(155,'calendar-kwsp-heverlee-leuven-vzw-901','KWSP Heverlee-Leuven vzw'),
(159,'calendar-flanders-trails-vzw-428','FLANDERS TRAILS vzw'),
(166,'calendar-stichting-de-4daagse-161','Stichting DE 4DAAGSE'),
(173,'calendar-tuffli-events-ag-589','Tuffli Events AG'),
(174,'calendar-w-c-de-bavostappers-zittaart-vzw-400','W.C. De Bavostappers Zittaart vzw'),
(187,'calendar-flowmotion-gmbh-946','flowmotion GmbH'),
(209,'veranstalter-22e4a3a1b95444a3993578312a9d9297','Ultramarsch'),
(220,'veranstalter-d690b28dafec4091a489778cd46f2372','Quaelixfaktor'),
(234,'veranstalter-e3dfcfc742ac459786162565c0fb7f10','Feiner Lauf'),
(252,'veranstalter-3614b01d98ab4a2e86ae9a2e24554e8f','Venloop'),
(256,'veranstalter-00020598d6ff4d8f8e19be6e5b5bebea','Arge Karwendelmarsch'),
(267,'veranstalter-39fb5f4748d24608b1ade29da3fd58aa','Pink Ribbon'),
(273,'veranstalter-6176f827bf374d80b5e4c2df448f2e5e','Café de Sport'),
(290,'veranstalter-66604aa5f3ac4b24b7ceb0bdd96052f6','OAI e.V.'),
(306,'veranstalter-0d6f3805dc2241b28b2a478e32155bde','Hiking Walk'),
(311,'veranstalter-69b6a31fed224d2289d2b200225119f3','W.S V. De Bosdravers Eksel'),
(313,'veranstalter-2b4e1e7dff654643ad0f6eee899dca29','Wandern und Walken Hochtaunus e.V.'),
(320,'veranstalter-b8e8d102a57e41968bd952b59b915e03','walking.be'),
(338,'veranstalter-973d966068f141f78eccf90431ef1486','Firmenwandertag'),
(393,'veranstalter-c6549756c1384808a540c09d85978fc5','TIQA Werbe- & Marketing'),
(395,'veranstalter-fd780f2349c746b6b31495cd5afbca20','Erzbergadventuredays'),
(431,'veranstalter-c4d70a775e8446c9b9f90f0ed49bb4ec','Koninklijke Wandelclub AVIAT Sint-Truiden vzw ism KSOO.'),
(477,'veranstalter-a565dff8b05c46fe828034e9f5913379','Tweedaagse'),
(488,'veranstalter-f1ea4f2591a742528a6b30deda439dc6','GaPa Trail'),
(525,'veranstalter-e818ddaaf1a342d39b38a47d6728ccbb','Wikiloc');
create temporary table cleanup_merges(source bigint primary key,target bigint not null) on commit drop;
insert into cleanup_merges values (209,151),
(30,173),
(220,79),
(154,93),
(70,46),
(477,46),
(120,159),
(311,125),
(20,174),
(48,155),
(393,395);
create temporary table cleanup_names(id bigint primary key,name text not null) on commit drop;
insert into cleanup_names values (151,'Ultramarsch'),
(173,'Tuffli Events'),
(79,'Quälixfaktor'),
(93,'100 km van Ieper'),
(46,'Tweedaagse Voettocht Blankenberge'),
(159,'Flanders Trails'),
(125,'W.S.V. De Bosdravers Eksel'),
(174,'De Bavostappers Zittaart'),
(155,'Wandelclub WSP Heverlee-Leuven'),
(395,'Erzberg Adventure Days'),
(1,'Megamarsch'),
(25,'Nord Marsch'),
(37,'Ultra Challenge'),
(62,'MOUNTAINMAN'),
(96,'Schritt für Schritt'),
(110,'Mammutmarsch'),
(143,'100 km Dodentocht'),
(166,'4Daagse'),
(187,'Tegernsee Marsch'),
(234,'Feinerlauf'),
(256,'Karwendelmarsch');
create temporary table cleanup_editions(event_id bigint primary key,series_id bigint,organizer_id bigint,target text) on commit drop;
insert into cleanup_editions values
(797,512,252,'64'),
(336,113,525,'89'),
(442,556,488,'290'),
(184,529,267,'320'),
(941,529,267,'320'),
(763,535,273,'252'),
(590,741,431,'ksoo'),
(237,560,71,'adventurewalk'),
(243,560,71,'adventurewalk'),
(315,608,71,'adventurewalk'),
(317,608,71,'adventurewalk'),
(391,560,71,'adventurewalk'),
(621,560,71,'adventurewalk'),
(376,198,71,'338'),
(377,245,71,'338'),
(381,309,71,'338'),
(384,439,71,'338'),
(385,7,71,'338'),
(388,67,71,'338'),
(389,436,71,'338'),
(390,446,71,'338'),
(588,584,313,'dreikoenigstour');

do $$
begin
  if exists(select 1 from cleanup_identity p left join uhl_reviews_private.organizers o using(id)
      where (o.slug,o.name,o.canonical_id) is distinct from (p.slug,p.name,null::bigint))
    or exists(select 1 from cleanup_editions p left join uhl_reviews_private.editions e using(event_id)
      where (e.series_id,e.organizer_id) is distinct from (p.series_id,p.organizer_id))
    or exists(select 1 from cleanup_editions p join uhl_reviews_private.reviews r using(event_id)) then
    raise exception 'organizer_cleanup_snapshot_changed';
  end if;
end $$;

insert into uhl_reviews_private.organizer_cleanup_journal(kind,row_id,before_state,after_state)
select 'organizer',o.id,jsonb_build_object('name',o.name,'canonical_id',o.canonical_id),'{}'
from uhl_reviews_private.organizers o where o.id in (select source from cleanup_merges union select id from cleanup_names);
insert into uhl_reviews_private.organizer_aliases(organizer_id,name,kind)
select o.id,o.name,'former' from uhl_reviews_private.organizers o join cleanup_identity p using(id)
on conflict do nothing;
update uhl_reviews_private.organizers o set canonical_id=p.target from cleanup_merges p where o.id=p.source;
update uhl_reviews_private.organizers o set name=p.name from cleanup_names p where o.id=p.id and o.name<>p.name;

with created as (
  insert into uhl_reviews_private.organizers(slug,name) values
  ('adventurewalk','AdventureWalk'),('dreikoenigstour','Dreikönigstour Starnberger See'),('ksoo','Campus Saffraanberg / KSOO')
  returning id
) insert into uhl_reviews_private.organizer_cleanup_journal
select 'organizer-new',id,null,'{}' from created;
with created as (
  insert into uhl_reviews_private.series(slug,name,locality)
  values ('harzmarsch-winterwanderung-thale','Harzmarsch Winterwanderung Thale','Thale') returning id
) insert into uhl_reviews_private.organizer_cleanup_journal select 'series-new',id,null,'{}' from created;

create temporary table cleanup_legal(organizer_id bigint,legal_name text) on commit drop;
insert into cleanup_legal values (1,'hundert24 GmbH'),
(25,'Nord-Marsch Sportevents UG (haftungsbeschränkt)'),
(37,'Action Challenge Ltd'),
(62,'MOUNTAINMAN GmbH'),
(96,'Schritt für Schritt UG (haftungsbeschränkt)'),
(110,'Mammutmarsch UG (haftungsbeschränkt)'),
(143,'100Km Dodentocht – Kadee vzw'),
(166,'Stichting DE 4DAAGSE'),
(187,'flowmotion GmbH'),
(256,'ARGE Karwendelmarsch (Achensee Tourismus und Region Seefeld)'),
(151,'jdXtrem UG (haftungsbeschränkt)'),
(173,'Tuffli Events AG'),
(93,'100 km van Ieper vzw'),
(46,'Internationale Tweedaagse van Blankenberge vzw'),
(159,'Flanders Trails vzw'),
(155,'KWSP Heverlee-Leuven vzw'),
(395,'TIQA Werbe- & Marketing GmbH'),
(71,'Laufszene Events GmbH'),
(338,'Laufszene Events GmbH'),
(107,'Wandern und Walken Hochtaunus e.V.'),
(313,'Wandern und Walken Hochtaunus e.V.'),
(126,'Dein Ostseeweg GmbH'),
(306,'F&T Sport GmbH'),
(252,'Stichting Venloop'),
(290,'Offroad Association International e.V.'),
(488,'Offroad Association International e.V.');
insert into cleanup_legal select id,case slug when 'adventurewalk' then 'Laufszene Events GmbH'
  when 'dreikoenigstour' then 'Wandern und Walken Hochtaunus e.V.' else 'Koninklijke School voor Onderofficieren' end
from uhl_reviews_private.organizers where slug in ('adventurewalk','dreikoenigstour','ksoo');
insert into uhl_reviews_private.organizer_entities(legal_name) select distinct legal_name from cleanup_legal on conflict do nothing;
insert into uhl_reviews_private.organizer_entity_links
select l.organizer_id,e.id from cleanup_legal l join uhl_reviews_private.organizer_entities e using(legal_name);
insert into uhl_reviews_private.organizer_aliases
select organizer_id,legal_name,'legal' from cleanup_legal on conflict do nothing;
insert into uhl_reviews_private.organizer_aliases values
(25,'Nordmarsch','variant'),(151,'JDXtreme UG','variant'),(155,'WSP Heverlee-Leuven','variant'),
(155,'KWSP Heverlee-Leuven','variant'),(395,'Erzbergadventuredays','variant') on conflict do nothing;

insert into uhl_reviews_private.organizer_cleanup_journal
select 'edition',e.event_id,jsonb_build_object('series_id',e.series_id,'organizer_id',e.organizer_id),'{}'
from uhl_reviews_private.editions e where e.organizer_id in (select source from cleanup_merges)
or e.event_id in (select event_id from cleanup_editions);
insert into uhl_reviews_private.organizer_cleanup_journal
select 'review',r.id,jsonb_build_object('organizer_id',r.organizer_id),jsonb_build_object('organizer_id',m.target)
from uhl_reviews_private.reviews r join cleanup_merges m on m.source=r.organizer_id;
update uhl_reviews_private.reviews r set organizer_id=m.target from cleanup_merges m where r.organizer_id=m.source;
update uhl_reviews_private.editions e set organizer_id=m.target from cleanup_merges m where e.organizer_id=m.source;
update uhl_reviews_private.editions e set organizer_id=o.id,
  series_id=case when p.event_id=797 then (select id from uhl_reviews_private.series where slug='harzmarsch-winterwanderung-thale') else e.series_id end
from cleanup_editions p join uhl_reviews_private.organizers o on (o.id::text=p.target or o.slug=p.target)
where e.event_id=p.event_id;
insert into uhl_reviews_private.edition_cooperations values (184,267),(941,267);

update uhl_reviews_private.organizer_cleanup_journal j set after_state=jsonb_build_object('name',o.name,'canonical_id',o.canonical_id)
from uhl_reviews_private.organizers o where j.kind in ('organizer','organizer-new') and j.row_id=o.id;
update uhl_reviews_private.organizer_cleanup_journal j set after_state=jsonb_build_object('series_id',e.series_id,'organizer_id',e.organizer_id)
from uhl_reviews_private.editions e where j.kind='edition' and j.row_id=e.event_id;

commit;
