-- Only the four approved competitions. Never seed winners or illustrative performances.
begin;
with translations(lang, final_rank, division_rule, climb_rule) as (values
('de','Endgültiger Platz 1. Bei gleicher Spitzenleistung gewinnen alle Erstplatzierten.','Meiste Kilometer in der Division. 2026 zählen die Gesamtkilometer, ab 2027 die Saisonkilometer.','Meiste positive Höhenmeter der Saison, mindestens 1.500 hm.'),
('en','Final first place. All tied leaders win.','Most kilometres in the division. Lifetime distance in 2026, season distance from 2027.','Most elevation gain in the season, at least 1,500 m.'),
('fr','Première place définitive. Tous les premiers ex æquo gagnent.','Plus grande distance de la division. Cumul général en 2026, distance de la saison dès 2027.','Plus fort dénivelé positif de la saison, au moins 1 500 m.'),
('nl','Eerste plaats in de eindstand. Bij een gedeelde eerste plaats wint iedereen die bovenaan staat.','Meeste kilometers in de divisie. In 2026 het totaal, vanaf 2027 de seizoensafstand.','Meeste hoogtemeters in het seizoen, minstens 1.500 m.'),
('it','Primo posto finale. Vincono tutti i primi a pari merito.','Più chilometri nella divisione. Totale storico nel 2026, stagionale dal 2027.','Massimo dislivello positivo stagionale, almeno 1.500 m.'),
('es','Primer puesto definitivo. Ganan todos los líderes empatados.','Mayor distancia de la división. Total histórico en 2026, de la temporada desde 2027.','Mayor desnivel positivo de la temporada, al menos 1.500 m.'),
('pl','Pierwsze miejsce w klasyfikacji końcowej. W razie remisu wygrywają wszyscy liderzy.','Najwięcej kilometrów w dywizji. W 2026 liczy się cały dorobek, od 2027 wynik sezonu.','Największa suma podejść w sezonie, minimum 1 500 m.'),
('cs','První místo v konečném pořadí. Při shodě vítězí všichni na prvním místě.','Nejvíce kilometrů v divizi. V roce 2026 celkem, od roku 2027 za sezónu.','Nejvíce nastoupaných metrů za sezónu, alespoň 1 500 m.'),
('da','Førsteplads i slutstillingen. Alle på en delt førsteplads vinder.','Flest kilometer i divisionen. Samlet distance i 2026, sæsondistance fra 2027.','Flest højdemeter opad i sæsonen, mindst 1.500 m.'),
('nb','Førsteplass i sluttstillingen. Alle på delt førsteplass vinner.','Flest kilometer i divisjonen. Total distanse i 2026, sesongdistanse fra 2027.','Flest høydemeter oppover i sesongen, minst 1 500 m.'),
('hu','Végső első hely. Holtverseny esetén minden első helyezett győz.','A legtöbb kilométer a divízióban. 2026-ban az össztáv, 2027-től az idény távja számít.','A legtöbb összesített szintemelkedés az idényben, legalább 1 500 m.'),
('sv','Förstaplats i slutställningen. Alla på delad förstaplats vinner.','Flest kilometer i divisionen. Total distans 2026, säsongsdistans från 2027.','Flest höjdmeter uppför under säsongen, minst 1 500 m.'),
('is','Fyrsta sæti í lokastöðunni. Allir sem deila fyrsta sæti vinna.','Flestir kílómetrar í deildinni. Heildarvegalengd 2026, vegalengd tímabilsins frá 2027.','Mesta samanlagða hækkun tímabilsins, að minnsta kosti 1.500 m.'),
('pt','Primeiro lugar final. Todos os primeiros classificados em igualdade vencem.','Maior distância da divisão. Total acumulado em 2026, distância da época a partir de 2027.','Maior desnível positivo da época, pelo menos 1 500 m.'),
('el','Πρώτη θέση στην τελική κατάταξη. Σε ισοβαθμία κερδίζουν όλοι οι πρώτοι.','Τα περισσότερα χιλιόμετρα στην κατηγορία. Το 2026 συνολικά, από το 2027 ανά σεζόν.','Η μεγαλύτερη θετική υψομετρική διαφορά της σεζόν, τουλάχιστον 1.500 μ.'),
('fi','Lopputulosten ensimmäinen sija. Kaikki jaetulla ykkössijalla voittavat.','Eniten kilometrejä divisioonassa. Vuonna 2026 kokonaismatka, vuodesta 2027 kauden matka.','Kauden suurin kokonaisnousu, vähintään 1 500 m.'),
('sl','Prvo mesto v končni razvrstitvi. Ob izenačenju zmagajo vsi na prvem mestu.','Največ kilometrov v diviziji. Leta 2026 skupna razdalja, od 2027 razdalja sezone.','Največ vzpona v sezoni, vsaj 1.500 m.'),
('sk','Prvé miesto v konečnom poradí. Pri zhode víťazia všetci na prvom mieste.','Najviac kilometrov v divízii. V roku 2026 celkovo, od roku 2027 za sezónu.','Najviac nastúpaných metrov za sezónu, aspoň 1 500 m.'),
('et','Esikoht lõpparvestuses. Kõik esikoha jagajad võidavad.','Kõige rohkem kilomeetreid divisjonis. 2026. aastal kogudistants, alates 2027. aastast hooaja distants.','Hooaja suurim tõusumeetrite summa, vähemalt 1500 m.'),
('lt','Pirmoji vieta galutinėje įskaitoje. Laimi visi pirmąją vietą pasidaliję dalyviai.','Daugiausia kilometrų divizione. 2026 m. bendras atstumas, nuo 2027 m. sezono atstumas.','Didžiausias per sezoną sukauptas pakilimas, bent 1 500 m.'),
('lv','Pirmā vieta kopvērtējumā. Uzvar visi, kas dala pirmo vietu.','Visvairāk kilometru divīzijā. 2026. gadā kopējais attālums, no 2027. gada sezonas attālums.','Lielākais sezonas kāpumu kopējais augstums, vismaz 1 500 m.'),
('sr','Прво место у коначном пласману. Побеђују сви који деле прво место.','Највише километара у дивизији. У 2026. укупно, од 2027. по сезони.','Највећи укупан успон у сезони, најмање 1.500 м.'),
('ro','Primul loc în clasamentul final. În caz de egalitate câștigă toți liderii.','Cei mai mulți kilometri în divizie. Totalul general în 2026, cel sezonier din 2027.','Cea mai mare diferență pozitivă de nivel cumulată în sezon, cel puțin 1.500 m.'),
('bg','Първо място в крайното класиране. Печелят всички, които делят първото място.','Най-много километри в дивизията. През 2026 г. общо, от 2027 г. за сезона.','Най-голямо сумарно изкачване за сезона, поне 1500 м.'),
('hr','Prvo mjesto u konačnom poretku. Pobjeđuju svi koji dijele prvo mjesto.','Najviše kilometara u diviziji. U 2026. ukupno, od 2027. po sezoni.','Najveći ukupni uspon u sezoni, najmanje 1.500 m.'),
('ca','Primer lloc final. Guanyen tots els líders empatats.','Més quilòmetres de la divisió. Total històric el 2026, de la temporada a partir del 2027.','Més desnivell positiu de la temporada, almenys 1.500 m.'),
('lb','Éischt Plaz am Schlussklassement. All déi op der éischter Plaz gewannen.','Déi meescht Kilometer an der Divisioun. 2026 zielt de Gesamttotal, vun 2027 un d’Distanz vun der Saison.','Déi meescht Héichtemeter biergop an der Saison, op d’mannst 1.500 m.'),
('ga','An chéad áit sa rangú deiridh. Buann gach duine atá ar comhchéim sa chéad áit.','An líon is mó ciliméadar sa roinn. An fad iomlán in 2026, fad an tséasúir ó 2027.','An t-ardú carnach is mó sa séasúr, 1,500 m ar a laghad.'),
('mt','L-ewwel post fil-klassifika finali. Jirbħu dawk kollha li jaqsmu l-ewwel post.','L-aktar kilometri fid-diviżjoni. It-total fl-2026, id-distanza tal-istaġun mill-2027.','L-akbar telgħa akkumulata fl-istaġun, mill-inqas 1,500 m.'),
('tr','Nihai sıralamada birincilik. Birinciliği paylaşan herkes kazanır.','Klasmanda en fazla kilometre. 2026’da toplam mesafe, 2027’den itibaren sezon mesafesi.','Sezonun en yüksek toplam irtifa kazanımı, en az 1.500 m.'),
('rm','Emprim plaz en il classament final. Tut quels che partan l’emprim plaz gudognan.','Ils pli blers kilometers en la divisiun. Il 2026 la distanza totala, a partir dal 2027 quella da la stagiun.','La pli gronda ascensiun cumulada da la stagiun, almain 1 500 m.'),
('cnr','Prvo mjesto u konačnom plasmanu. Pobjeđuju svi koji dijele prvo mjesto.','Najviše kilometara u diviziji. U 2026. ukupno, od 2027. po sezoni.','Najveći ukupni uspon u sezoni, najmanje 1.500 m.'),
('nn','Førsteplass i sluttstillinga. Alle på delt førsteplass vinn.','Flest kilometer i divisjonen. Samla distanse i 2026, sesongdistanse frå 2027.','Flest høgdemeter oppover i sesongen, minst 1 500 m.'),
('uk','Перше місце в підсумковому рейтингу. Перемагають усі, хто поділяє перше місце.','Найбільше кілометрів у дивізіоні. У 2026 році загалом, з 2027 року за сезон.','Найбільший сумарний набір висоти за сезон, щонайменше 1 500 м.'),
('ru','Первое место в итоговом рейтинге. Побеждают все, кто делит первое место.','Больше всего километров в дивизионе. В 2026 году за всё время, с 2027 года за сезон.','Наибольший суммарный набор высоты за сезон, не менее 1 500 м.')
)
insert into uhl_awards.catalog(code,category,difficulty,scope,competition,labels,emblem,overlay,approval,published)
select 'champion-'||c,'championship',5,'title',c,
 jsonb_object_agg(lang,jsonb_build_object('title',initcap(c)||' Champion','description',final_rank,
 'requirements',case when c='skyscraper' then climb_rule else division_rule end)),
 '/awards/'||c||'/2026.webp','/awards/'||c||'/1920.webp','UHL Championship Titles 2026 · 2026-12-29',true
from unnest(array['silver','gold','platinum','skyscraper']) c cross join translations group by c;
commit;
