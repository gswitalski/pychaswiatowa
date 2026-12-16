-- seed: admin recipes and cookbooks
-- description: 50 public recipes for admin@pychaswiatowa.pl, each with an
--       Unsplash photo and normalized ingredients marked READY.
--       Three published, unpromoted cookbooks take 10 recipes each.
--       The remaining 20 recipes stay outside every cookbook.
-- tables affected: recipes, recipe_families, recipe_normalized_ingredients,
--       cookbooks, cookbook_recipes
-- dependencies: 01_seed_users.sql, categories, parse_text_to_jsonb
-- note: idempotent. Re-running restores visibility, photos, READY status
--       and the three cookbooks presentation. A storage cover already
--       saved on a cookbook is left unchanged. Photos are public Unsplash
--       addresses, not files in the recipe-images bucket.

do $$
begin
    if to_regclass('pg_temp.seed_admin_dishes') is not null then
        drop table pg_temp.seed_admin_dishes;
    end if;
    if to_regclass('pg_temp.seed_admin_cookbooks') is not null then
        drop table pg_temp.seed_admin_cookbooks;
    end if;
end $$;

create temporary table seed_admin_dishes (
    cookbook_key text,
    position_in_book integer,
    name text primary key,
    category_name text not null,
    description text not null,
    image_url text not null unique,
    steps_raw text not null,
    items jsonb not null
);

insert into seed_admin_dishes (
    cookbook_key, position_in_book, name, category_name, description,
    image_url, steps_raw, items
) values
    ('sniadania', 0, 'Owsianka z jabłkiem i cynamonem', 'Śniadanie', 'Kaszka na mleku z prażonym jabłkiem i cynamonem.', 'https://images.unsplash.com/photo-1493770348161-369560ae357d?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Płatki zalej mlekiem i gotuj 5 minut, mieszając.
- Jabłko zetrzyj i wrzuć do garnka.
- Dodaj cynamon i podgrzewaj jeszcze minutę.
- Przełóż do miseczki i polej miodem.', '[{"name":"płatki owsiane","unit":"g","amount":80},{"name":"mleko","unit":"ml","amount":250},{"name":"jabłko","unit":"szt.","amount":1},{"name":"cynamon","unit":"łyżeczka","amount":1},{"name":"miód","unit":"łyżka","amount":1}]'::jsonb),
    ('sniadania', 1, 'Jajka sadzone na maśle', 'Śniadanie', 'Sadzone jajka z miękkim żółtkiem, prosto z patelni.', 'https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Masło rozgrzej na patelni, aż zacznie się pienić.
- Wbij jajka i smaż na małym ogniu pod przykryciem.
- Dopraw solą i pieprzem.
- Podawaj od razu, ze szczypiorkiem.', '[{"name":"jajko","unit":"szt.","amount":2},{"name":"masło","unit":"g","amount":15},{"name":"szczypiorek","unit":"łyżka","amount":1},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    ('sniadania', 2, 'Tosty z awokado', 'Śniadanie', 'Chrupiący tost z rozgniecionym awokado i cytryną.', 'https://images.unsplash.com/photo-1495214783159-3503fd1b572d?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Chleb opiecz na złoto.
- Awokado rozgnieć widelcem z sokiem z cytryny.
- Dopraw solą i pieprzem.
- Nałóż pastę na tosty i posyp chili.', '[{"name":"chleb","unit":"kromka","amount":2},{"name":"awokado","unit":"szt.","amount":1},{"name":"cytryna","unit":"szt.","amount":1},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null},{"name":"chili","unit":"szczypta","amount":1}]'::jsonb),
    ('sniadania', 3, 'Granola pieczona z orzechami', 'Śniadanie', 'Chrupiąca granola z orzechami i miodem do jogurtu.', 'https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Płatki wymieszaj z orzechami, miodem i olejem.
- Rozłóż na blasze cienką warstwą.
- Piecz 20 minut w 160 stopniach, mieszając w połowie.
- Wystudź i przełóż do słoika.', '[{"name":"płatki owsiane","unit":"g","amount":200},{"name":"orzech","unit":"g","amount":80},{"name":"miód","unit":"łyżka","amount":3},{"name":"olej","unit":"łyżka","amount":2},{"name":"cynamon","unit":"łyżeczka","amount":1}]'::jsonb),
    ('sniadania', 4, 'Jogurt grecki z miodem', 'Śniadanie', 'Gęsty jogurt z miodem, orzechami i owocami.', 'https://images.unsplash.com/photo-1490818387583-1baba5e638af?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Jogurt przełóż do miseczki.
- Dodaj owoce i posiekane orzechy.
- Polej miodem.
- Podawaj od razu.', '[{"name":"jogurt grecki","unit":"g","amount":200},{"name":"miód","unit":"łyżka","amount":1},{"name":"orzech","unit":"g","amount":20},{"name":"owoce","unit":"g","amount":80}]'::jsonb),
    ('sniadania', 5, 'Kanapki z wędzonym łososiem', 'Śniadanie', 'Pieczywo z serkiem, wędzonym łososiem i koperkiem.', 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Chleb posmaruj serkiem śmietankowym.
- Ułóż plastry łososia.
- Skrop cytryną i posyp koperkiem.
- Dopraw pieprzem.', '[{"name":"chleb","unit":"kromka","amount":2},{"name":"serek śmietankowy","unit":"g","amount":60},{"name":"łosoś wędzony","unit":"g","amount":80},{"name":"cytryna","unit":"szt.","amount":1},{"name":"koperek","unit":"łyżka","amount":1}]'::jsonb),
    ('sniadania', 6, 'Placki bananowe', 'Śniadanie', 'Miękkie placki z dojrzałego banana, bez cukru.', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Banana rozgnieć z jajkiem.
- Wmieszaj mąkę i proszek do pieczenia.
- Smaż małe placki po 2 minuty z każdej strony.
- Podawaj z miodem.', '[{"name":"banan","unit":"szt.","amount":2},{"name":"jajko","unit":"szt.","amount":1},{"name":"mąka","unit":"g","amount":80},{"name":"proszek do pieczenia","unit":"łyżeczka","amount":1},{"name":"miód","unit":"łyżka","amount":1}]'::jsonb),
    ('sniadania', 7, 'Omlet ze szpinakiem i fetą', 'Śniadanie', 'Puszysty omlet ze szpinakiem i pokruszoną fetą.', 'https://images.unsplash.com/photo-1504754524776-8f4f37790ca0?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Jajka roztrzep z solą i pieprzem.
- Szpinak podduś na maśle, aż zwiędnie.
- Zalej jajkiem i smaż na małym ogniu.
- Pod koniec posyp fetą i złóż na pół.', '[{"name":"jajko","unit":"szt.","amount":3},{"name":"szpinak","unit":"g","amount":60},{"name":"ser feta","unit":"g","amount":40},{"name":"masło","unit":"g","amount":10},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    ('sniadania', 8, 'Placuszki owsiane z jagodami', 'Śniadanie', 'Małe placuszki z płatków i jogurtu, z jagodami.', 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Płatki wymieszaj z jogurtem, jajkiem i mąką.
- Wmieszaj jagody.
- Smaż łyżki ciasta po 2 minuty z każdej strony.
- Podawaj ciepłe.', '[{"name":"płatki owsiane","unit":"g","amount":100},{"name":"jogurt","unit":"g","amount":120},{"name":"jajko","unit":"szt.","amount":1},{"name":"mąka","unit":"g","amount":40},{"name":"jagoda","unit":"g","amount":80}]'::jsonb),
    ('sniadania', 9, 'Jajka zapiekane ze szpinakiem', 'Śniadanie', 'Jajka zapiekane w szpinaku, prosto z kokilek.', 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Szpinak podduś z czosnkiem na oliwie.
- Przełóż do kokilek i zrób gniazda.
- Wbij jajka i zapiekaj 12 minut w 180 stopniach.
- Dopraw solą i pieprzem.', '[{"name":"jajko","unit":"szt.","amount":2},{"name":"szpinak","unit":"g","amount":150},{"name":"czosnek","unit":"ząbek","amount":1},{"name":"oliwa","unit":"łyżka","amount":1},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    ('obiad', 0, 'Kotlety mielone', 'Danie główne', 'Soczyste kotlety z mięsa mielonego i cebuli.', 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Mięso wymieszaj z cebulą, jajkiem, bułką tartą i czosnkiem.
- Dopraw solą i pieprzem, uformuj kotlety.
- Smaż po 4 minuty z każdej strony.
- Podawaj z ziemniakami.', '[{"name":"mięso mielone","unit":"g","amount":500},{"name":"cebula","unit":"szt.","amount":1},{"name":"jajko","unit":"szt.","amount":1},{"name":"bułka tarta","unit":"łyżka","amount":3},{"name":"czosnek","unit":"ząbek","amount":1},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    ('obiad', 1, 'Łosoś pieczony z cytryną', 'Danie główne', 'Filet z łososia pieczony z cytryną i koperkiem.', 'https://images.unsplash.com/photo-1559847844-5315695dadae?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Filet skrop oliwą i sokiem z cytryny.
- Dopraw solą, pieprzem i koperkiem.
- Piecz 15 minut w 190 stopniach.
- Podawaj z plasterkiem cytryny.', '[{"name":"łosoś","unit":"g","amount":400},{"name":"cytryna","unit":"szt.","amount":1},{"name":"koperek","unit":"łyżka","amount":2},{"name":"oliwa","unit":"łyżka","amount":1},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    ('obiad', 2, 'Kurczak pieczony z ziołami', 'Danie główne', 'Udka pieczone z czosnkiem, tymiankiem i oliwą.', 'https://images.unsplash.com/photo-1532550907401-a500c9a57435?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Udka natrzyj oliwą, czosnkiem i tymiankiem.
- Dopraw solą i pieprzem.
- Piecz 40 minut w 190 stopniach.
- Pod koniec podlej sosem z brytfanki.', '[{"name":"udko z kurczaka","unit":"szt.","amount":4},{"name":"czosnek","unit":"ząbek","amount":3},{"name":"tymianek","unit":"łyżeczka","amount":1},{"name":"oliwa","unit":"łyżka","amount":2},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    ('obiad', 3, 'Pulpety w sosie pomidorowym', 'Danie główne', 'Mięsne pulpety duszone w sosie z pomidorów.', 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Z mięsa, jajka, cebuli i bułki uformuj pulpety.
- Obsmaż je na oliwie.
- Zalej pomidorami i czosnkiem, duś 25 minut.
- Dopraw solą, pieprzem i bazylią.', '[{"name":"mięso mielone","unit":"g","amount":400},{"name":"jajko","unit":"szt.","amount":1},{"name":"cebula","unit":"szt.","amount":1},{"name":"bułka tarta","unit":"łyżka","amount":2},{"name":"pomidor","unit":"g","amount":400},{"name":"czosnek","unit":"ząbek","amount":2},{"name":"bazylia","unit":"łyżka","amount":1}]'::jsonb),
    ('obiad', 4, 'Schab pieczony z jabłkami', 'Danie główne', 'Schab pieczony z jabłkiem, majerankiem i cebulą.', 'https://images.unsplash.com/photo-1558030006-450675393462?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Mięso natrzyj solą, pieprzem i majerankiem.
- Obłóż plastrami jabłka i cebuli.
- Piecz pod przykryciem 70 minut w 180 stopniach.
- Odkryj na ostatnie 15 minut, żeby skórka się zarumieniła.', '[{"name":"schab","unit":"g","amount":800},{"name":"jabłko","unit":"szt.","amount":2},{"name":"cebula","unit":"szt.","amount":1},{"name":"majeranek","unit":"łyżeczka","amount":1},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    ('obiad', 5, 'Makaron z sosem pomidorowym', 'Danie główne', 'Makaron w krótkim sosie z pomidorów i bazylii.', 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Cebulę i czosnek zeszklij na oliwie.
- Dodaj pomidory i gotuj 15 minut.
- Makaron ugotuj al dente.
- Wymieszaj z sosem, bazylią i parmezanem.', '[{"name":"makaron","unit":"g","amount":300},{"name":"pomidor","unit":"g","amount":400},{"name":"cebula","unit":"szt.","amount":1},{"name":"czosnek","unit":"ząbek","amount":2},{"name":"bazylia","unit":"łyżka","amount":2},{"name":"parmezan","unit":"g","amount":30}]'::jsonb),
    ('obiad', 6, 'Risotto z dynią', 'Danie główne', 'Kremowe risotto z pieczoną dynią i parmezanem.', 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Dynię upiecz 25 minut w 200 stopniach.
- Ryż szklij na maśle, podlewaj ciepłym bulionem.
- Pod koniec wmieszaj dynię i parmezan.
- Dopraw solą i pieprzem.', '[{"name":"ryż arborio","unit":"g","amount":250},{"name":"dynia","unit":"g","amount":300},{"name":"bulion","unit":"ml","amount":800},{"name":"parmezan","unit":"g","amount":40},{"name":"masło","unit":"g","amount":30},{"name":"cebula","unit":"szt.","amount":1}]'::jsonb),
    ('obiad', 7, 'Wołowina duszona w winie', 'Danie główne', 'Wołowina długa duszona z winem, marchewką i cebulą.', 'https://images.unsplash.com/photo-1432139555190-58524dae6a55?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Mięso obsmaż porcjami na oliwie.
- Dodaj warzywa i zalej winem oraz bulionem.
- Duś pod przykryciem 2 godziny.
- Dopraw solą, pieprzem i tymiankiem.', '[{"name":"wołowina","unit":"g","amount":700},{"name":"wino czerwone","unit":"ml","amount":200},{"name":"bulion","unit":"ml","amount":300},{"name":"marchewka","unit":"szt.","amount":2},{"name":"cebula","unit":"szt.","amount":1},{"name":"tymianek","unit":"łyżeczka","amount":1}]'::jsonb),
    ('obiad', 8, 'Klopsiki z indyka', 'Danie główne', 'Lekkie klopsiki z indyka duszone w sosie koperkowym.', 'https://images.unsplash.com/photo-1561758033-d89a9ad46330?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Mięso wymieszaj z jajkiem, cebulą i bułką tartą.
- Uformuj małe klopsiki i obsmaż je.
- Podlej bulionem i duś 15 minut.
- Na koniec wmieszaj koperek i śmietanę.', '[{"name":"mięso z indyka","unit":"g","amount":450},{"name":"jajko","unit":"szt.","amount":1},{"name":"cebula","unit":"szt.","amount":1},{"name":"bułka tarta","unit":"łyżka","amount":2},{"name":"bulion","unit":"ml","amount":200},{"name":"śmietana","unit":"ml","amount":80},{"name":"koperek","unit":"łyżka","amount":2}]'::jsonb),
    ('obiad', 9, 'Zapiekanka ziemniaczana', 'Danie główne', 'Ziemniaki zapiekane z pieczarkami, cebulą i serem.', 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Ziemniaki pokrój w plastry i obgotuj 8 minut.
- Pieczarki i cebulę podsmaż.
- Układaj warstwami w naczyniu, polej śmietaną.
- Posyp serem i zapiekaj 30 minut w 190 stopniach.', '[{"name":"ziemniak","unit":"g","amount":800},{"name":"pieczarka","unit":"g","amount":250},{"name":"cebula","unit":"szt.","amount":1},{"name":"śmietana","unit":"ml","amount":200},{"name":"ser żółty","unit":"g","amount":100},{"name":"sól","unit":null,"amount":null}]'::jsonb),
    ('slodki', 0, 'Budyń waniliowy z malinami', 'Deser', 'Gładki budyń waniliowy podany z malinami.', 'https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Mleko zagotuj z cukrem i wanilią.
- Żółtka wymieszaj z mąką ziemniaczaną i odrobiną mleka.
- Wlej do garnka i gotuj do zgęstnienia, mieszając.
- Wystudź i podaj z malinami.', '[{"name":"mleko","unit":"ml","amount":500},{"name":"żółtko","unit":"szt.","amount":3},{"name":"cukier","unit":"g","amount":60},{"name":"mąka ziemniaczana","unit":"g","amount":40},{"name":"wanilia","unit":"laska","amount":1},{"name":"malina","unit":"g","amount":150}]'::jsonb),
    ('slodki', 1, 'Ciasto jogurtowe', 'Deser', 'Proste ciasto jogurtowe, wilgotne na drugi dzień.', 'https://images.unsplash.com/photo-1612203985729-70726954388c?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Jogurt utrzyj z cukrem, jajkami i olejem.
- Dodaj mąkę i proszek do pieczenia.
- Wylej do formy i piecz 40 minut w 170 stopniach.
- Po ostudzeniu oprósz cukrem pudrem.', '[{"name":"jogurt","unit":"g","amount":200},{"name":"cukier","unit":"g","amount":150},{"name":"jajko","unit":"szt.","amount":2},{"name":"olej","unit":"ml","amount":80},{"name":"mąka","unit":"g","amount":220},{"name":"proszek do pieczenia","unit":"łyżeczka","amount":2}]'::jsonb),
    ('slodki', 2, 'Kruche ciasteczka maślane', 'Deser', 'Maślane ciasteczka kruche, do herbaty.', 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Masło utrzyj z cukrem pudrem.
- Dodaj żółtko i mąkę, zagnieć szybko.
- Schłodź 30 minut, wytnij kształty.
- Piecz 12 minut w 170 stopniach.', '[{"name":"masło","unit":"g","amount":150},{"name":"cukier puder","unit":"g","amount":60},{"name":"żółtko","unit":"szt.","amount":1},{"name":"mąka","unit":"g","amount":220}]'::jsonb),
    ('slodki', 3, 'Mus czekoladowy', 'Deser', 'Gęsty mus z gorzkiej czekolady i śmietanki.', 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Czekoladę rozpuść z masłem nad parą.
- Śmietankę ubij na miękko.
- Połącz z czekoladą i żółtkami.
- Schładzaj co najmniej 3 godziny.', '[{"name":"czekolada gorzka","unit":"g","amount":150},{"name":"śmietanka","unit":"ml","amount":200},{"name":"masło","unit":"g","amount":30},{"name":"żółtko","unit":"szt.","amount":2},{"name":"cukier","unit":"g","amount":30}]'::jsonb),
    ('slodki', 4, 'Jabłka pod kruszonką', 'Deser', 'Kwaśne jabłka zapiekane pod maślaną kruszonką.', 'https://images.unsplash.com/photo-1587314168485-3236d6710814?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Jabłka pokrój i wymieszaj z cukrem oraz cynamonem.
- Mąkę rozetrzyj z masłem i cukrem na kruszonkę.
- Przykryj owoce i piecz 35 minut w 180 stopniach.
- Podawaj letnie.', '[{"name":"jabłko","unit":"szt.","amount":5},{"name":"mąka","unit":"g","amount":100},{"name":"masło","unit":"g","amount":70},{"name":"cukier","unit":"g","amount":60},{"name":"cynamon","unit":"łyżeczka","amount":1}]'::jsonb),
    ('slodki', 5, 'Lody waniliowe', 'Lody', 'Domowe lody na śmietance i żółtkach, bez maszyny.', 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Śmietankę podgrzej z mlekiem, cukrem i wanilią.
- Zaparz żółtka i ogrzewaj do lekkiego zgęstnienia.
- Ostudź, wlej do pudełka i zamrażaj 4 godziny.
- Co godzinę przemieszaj, żeby masa była gładka.', '[{"name":"śmietanka","unit":"ml","amount":300},{"name":"mleko","unit":"ml","amount":200},{"name":"żółtko","unit":"szt.","amount":4},{"name":"cukier","unit":"g","amount":90},{"name":"wanilia","unit":"laska","amount":1}]'::jsonb),
    ('slodki', 6, 'Galaretka owocowa', 'Deser', 'Galaretka z soku i świeżych owoców.', 'https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Żelatynę namocz w zimnej wodzie.
- Sok podgrzej z cukrem i rozpuść w nim żelatynę.
- Dodaj owoce i wlej do miseczek.
- Schładzaj co najmniej 4 godziny.', '[{"name":"sok owocowy","unit":"ml","amount":500},{"name":"żelatyna","unit":"g","amount":15},{"name":"cukier","unit":"g","amount":40},{"name":"owoce","unit":"g","amount":200}]'::jsonb),
    ('slodki', 7, 'Babka piaskowa', 'Deser', 'Klasyczna babka ucierana, do kawy.', 'https://images.unsplash.com/photo-1488900128323-21503983a07e?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Masło utrzyj z cukrem i żółtkami.
- Dodaj mąkę z proszkiem na przemian z mlekiem.
- Wmieszaj ubitą pianę z białek.
- Piecz 50 minut w 170 stopniach.', '[{"name":"masło","unit":"g","amount":200},{"name":"cukier","unit":"g","amount":180},{"name":"jajko","unit":"szt.","amount":4},{"name":"mąka","unit":"g","amount":250},{"name":"mleko","unit":"ml","amount":80},{"name":"proszek do pieczenia","unit":"łyżeczka","amount":2}]'::jsonb),
    ('slodki', 8, 'Naleśniki z twarogiem', 'Deser', 'Cienkie naleśniki z słodkim twarogiem i rodzynkami.', 'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Z mąki, mleka i jajek zrób ciasto naleśnikowe.
- Usmaż cienkie naleśniki.
- Twaróg wymieszaj z cukrem, żółtkiem i rodzynkami.
- Nakręć rulony i podawaj ciepłe.', '[{"name":"mąka","unit":"g","amount":150},{"name":"mleko","unit":"ml","amount":250},{"name":"jajko","unit":"szt.","amount":2},{"name":"twaróg","unit":"g","amount":250},{"name":"cukier","unit":"g","amount":40},{"name":"rodzynka","unit":"g","amount":30}]'::jsonb),
    ('slodki', 9, 'Pączki serowe', 'Deser', 'Smażone kuleczki z twarogu, oprószone cukrem pudrem.', 'https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Twaróg rozetrzyj z żółtkiem, cukrem i mąką.
- Uformuj kulki.
- Smaż na oleju na złoty kolor.
- Odsącz i oprósz cukrem pudrem.', '[{"name":"twaróg","unit":"g","amount":400},{"name":"żółtko","unit":"szt.","amount":2},{"name":"cukier","unit":"g","amount":40},{"name":"mąka","unit":"g","amount":80},{"name":"cukier puder","unit":"g","amount":20},{"name":"olej","unit":"ml","amount":400}]'::jsonb),
    (null, null, 'Krem z dyni', 'Zupa', 'Aksamitny krem z pieczonej dyni i imbiru.', 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Dynię i cebulę upiecz 25 minut.
- Zalej bulionem, dodaj imbir i gotuj 10 minut.
- Zmiksuj na gładko.
- Dopraw solą i podaj ze śmietaną.', '[{"name":"dynia","unit":"g","amount":600},{"name":"cebula","unit":"szt.","amount":1},{"name":"bulion","unit":"ml","amount":700},{"name":"imbir","unit":"cm","amount":2},{"name":"śmietana","unit":"łyżka","amount":2},{"name":"sól","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Barszcz czerwony', 'Zupa', 'Czysty barszcz na burakach, z czosnkiem i kminkiem.', 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Buraki zalej bulionem i gotuj 40 minut.
- Dodaj czosnek, liść laurowy i kminek.
- Przecedź, buraków nie miksuj.
- Dopraw octem, solą i cukrem.', '[{"name":"burak","unit":"g","amount":500},{"name":"bulion","unit":"ml","amount":1000},{"name":"czosnek","unit":"ząbek","amount":2},{"name":"kminek","unit":"łyżeczka","amount":1},{"name":"ocet","unit":"łyżka","amount":1},{"name":"sól","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Zupa brokułowa', 'Zupa', 'Krem z brokuła i ziemniaka, bez śmietany.', 'https://images.unsplash.com/photo-1499028344343-cd173ffc68a9?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Cebulę zeszklij, dodaj ziemniaka i bulion.
- Wrzuć brokuł i gotuj 15 minut.
- Zmiksuj, zostaw kilka różyczek.
- Dopraw solą i pieprzem.', '[{"name":"brokuł","unit":"g","amount":400},{"name":"ziemniak","unit":"szt.","amount":1},{"name":"cebula","unit":"szt.","amount":1},{"name":"bulion","unit":"ml","amount":700},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Krem z pieczarek', 'Zupa', 'Kremowa zupa z pieczarek i cebuli.', 'https://images.unsplash.com/photo-1551218808-94e220e084d2?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Pieczarki i cebulę podsmaż na maśle.
- Zalej bulionem i gotuj 15 minut.
- Zmiksuj, wmieszaj śmietanę.
- Dopraw solą, pieprzem i natką.', '[{"name":"pieczarka","unit":"g","amount":400},{"name":"cebula","unit":"szt.","amount":1},{"name":"bulion","unit":"ml","amount":700},{"name":"śmietana","unit":"ml","amount":100},{"name":"masło","unit":"g","amount":20},{"name":"natka pietruszki","unit":"łyżka","amount":1}]'::jsonb),
    (null, null, 'Zupa jarzynowa', 'Zupa', 'Lekka zupa z marchewki, pietruszki, selera i ziemniaków.', 'https://images.unsplash.com/photo-1565299507177-b0ac66763828?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Warzywa pokrój w kostkę.
- Zalej bulionem i gotuj 25 minut.
- Dopraw solą, pieprzem i liściem laurowym.
- Posyp koperkiem.', '[{"name":"marchewka","unit":"szt.","amount":2},{"name":"pietruszka","unit":"szt.","amount":1},{"name":"seler","unit":"szt.","amount":1},{"name":"ziemniak","unit":"szt.","amount":2},{"name":"bulion","unit":"ml","amount":1200},{"name":"koperek","unit":"łyżka","amount":1}]'::jsonb),
    (null, null, 'Surówka z marchewki', 'Dodatek', 'Chrupiąca surówka z marchewki, jabłka i cytryny.', 'https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Marchewkę i jabłko zetrzyj na tarce.
- Skrop sokiem z cytryny.
- Wymieszaj z olejem i solą.
- Odstaw na 10 minut.', '[{"name":"marchewka","unit":"szt.","amount":3},{"name":"jabłko","unit":"szt.","amount":1},{"name":"cytryna","unit":"szt.","amount":1},{"name":"olej","unit":"łyżka","amount":1},{"name":"sól","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Kasza gryczana z grzybami', 'Dodatek', 'Prażona kasza gryczana z duszonymi pieczarkami.', 'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Kaszę upraż na suchej patelni i zalej wodą.
- Gotuj pod przykryciem 15 minut.
- Pieczarki i cebulę podsmaż.
- Wymieszaj z kaszą, dopraw solą i pieprzem.', '[{"name":"kasza gryczana","unit":"g","amount":200},{"name":"woda","unit":"ml","amount":400},{"name":"pieczarka","unit":"g","amount":200},{"name":"cebula","unit":"szt.","amount":1},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Pieczone warzywa korzeniowe', 'Dodatek', 'Marchew, pietruszka i burak pieczone z tymiankiem.', 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Warzywa pokrój w słupki.
- Wymieszaj z oliwą, solą i tymiankiem.
- Piecz 35 minut w 200 stopniach.
- Podawaj ciepłe.', '[{"name":"marchewka","unit":"szt.","amount":3},{"name":"pietruszka","unit":"szt.","amount":2},{"name":"burak","unit":"szt.","amount":2},{"name":"oliwa","unit":"łyżka","amount":2},{"name":"tymianek","unit":"łyżeczka","amount":1},{"name":"sól","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Sałatka z buraka', 'Przekąska', 'Pieczony burak z fetą, orzechem i octem.', 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Buraki upiecz do miękkości i pokrój.
- Wymieszaj z octem i oliwą.
- Dodaj fetę i orzechy.
- Dopraw pieprzem.', '[{"name":"burak","unit":"g","amount":400},{"name":"ser feta","unit":"g","amount":80},{"name":"orzech","unit":"g","amount":30},{"name":"ocet","unit":"łyżka","amount":1},{"name":"oliwa","unit":"łyżka","amount":1}]'::jsonb),
    (null, null, 'Bruschetta z pomidorami', 'Przekąska', 'Grzanki z pomidorem, czosnkiem i bazylią.', 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Chleb opiecz i potrzyj czosnkiem.
- Pomidory pokrój i wymieszaj z bazylią oraz oliwą.
- Dopraw solą i pieprzem.
- Nałóż na grzanki tuż przed podaniem.', '[{"name":"chleb","unit":"kromka","amount":4},{"name":"pomidor","unit":"szt.","amount":3},{"name":"czosnek","unit":"ząbek","amount":1},{"name":"bazylia","unit":"łyżka","amount":2},{"name":"oliwa","unit":"łyżka","amount":2}]'::jsonb),
    (null, null, 'Leczo warzywne', 'Danie główne', 'Papryka, cukinia i pomidory duszone z papryką słodką.', 'https://images.unsplash.com/photo-1571997478779-2adcbbe9ab2f?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Cebulę zeszklij, dodaj paprykę i cukinię.
- Wrzuć pomidory i duś 20 minut.
- Dopraw papryką słodką, solą i pieprzem.
- Podawaj z pieczywem.', '[{"name":"papryka","unit":"szt.","amount":3},{"name":"cukinia","unit":"szt.","amount":1},{"name":"pomidor","unit":"g","amount":300},{"name":"cebula","unit":"szt.","amount":1},{"name":"papryka słodka","unit":"łyżeczka","amount":1},{"name":"sól","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Fasolka szparagowa', 'Dodatek', 'Fasolka szparagowa z masłem i bułką tartą.', 'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Fasolkę ugotuj w osolonej wodzie na półtwardo.
- Na maśle zrumień bułkę tartą.
- Wrzuć odsączoną fasolkę.
- Dopraw pieprzem.', '[{"name":"fasolka szparagowa","unit":"g","amount":400},{"name":"masło","unit":"g","amount":20},{"name":"bułka tarta","unit":"łyżka","amount":2},{"name":"sól","unit":null,"amount":null},{"name":"pieprz","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Ziemniaczane puree', 'Dodatek', 'Gładkie puree z masłem i ciepłym mlekiem.', 'https://images.unsplash.com/photo-1594007654729-407eedc4be65?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Ziemniaki ugotuj do miękkości.
- Odparuj i przeciśnij.
- Wbij masło i wlewaj ciepłe mleko.
- Dopraw solą.', '[{"name":"ziemniak","unit":"g","amount":700},{"name":"masło","unit":"g","amount":40},{"name":"mleko","unit":"ml","amount":100},{"name":"sól","unit":null,"amount":null}]'::jsonb),
    (null, null, 'Sałatka z komosą', 'Przekąska', 'Komosa z ogórkiem, pomidorem i natką.', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Komosę wypłucz i ugotuj w osolonej wodzie.
- Ostudź i wymieszaj z warzywami.
- Skrop oliwą i cytryną.
- Dopraw solą i pieprzem.', '[{"name":"komosa","unit":"g","amount":150},{"name":"ogórek","unit":"szt.","amount":1},{"name":"pomidor","unit":"szt.","amount":2},{"name":"natka pietruszki","unit":"łyżka","amount":2},{"name":"oliwa","unit":"łyżka","amount":2},{"name":"cytryna","unit":"szt.","amount":1}]'::jsonb),
    (null, null, 'Chleb pszenny', 'Pieczywo', 'Prosty chleb pszenny na drożdżach, na jeden bochenek.', 'https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Drożdże rozpuść w ciepłym mleku z łyżką cukru.
- Dodaj mąkę, sól i oliwę, wyrabiaj 10 minut.
- Odstaw do podwojenia, uformuj bochenek.
- Piecz 35 minut w 200 stopniach.', '[{"name":"mąka pszenna","unit":"g","amount":500},{"name":"mleko","unit":"ml","amount":300},{"name":"drożdże","unit":"g","amount":15},{"name":"cukier","unit":"łyżka","amount":1},{"name":"sól","unit":"łyżeczka","amount":1},{"name":"oliwa","unit":"łyżka","amount":2}]'::jsonb),
    (null, null, 'Bułeczki maślane', 'Pieczywo', 'Miękkie bułeczki maślane do śniadania.', 'https://images.unsplash.com/photo-1598373182133-52452f7691ef?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Drożdże rozpuść w ciepłym mleku.
- Dodaj mąkę, masło, cukier, sól i jajko.
- Po wyrośnięciu uformuj bułki i odstaw jeszcze 30 minut.
- Posmaruj jajkiem i piecz 15 minut w 190 stopniach.', '[{"name":"mąka","unit":"g","amount":400},{"name":"mleko","unit":"ml","amount":180},{"name":"masło","unit":"g","amount":50},{"name":"drożdże","unit":"g","amount":12},{"name":"jajko","unit":"szt.","amount":1},{"name":"cukier","unit":"łyżka","amount":1}]'::jsonb),
    (null, null, 'Lemoniada cytrynowa', 'Napój', 'Cytryna, mięta i miód, rozcieńczone zimną wodą.', 'https://images.unsplash.com/photo-1497534446932-c925b458314e?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Z cytryn wyciśnij sok.
- Wymieszaj z miodem, aż się rozpuści.
- Dolej zimną wodę i dodaj miętę.
- Podawaj z lodem.', '[{"name":"cytryna","unit":"szt.","amount":3},{"name":"miód","unit":"łyżka","amount":3},{"name":"woda","unit":"ml","amount":800},{"name":"mięta","unit":"gałązka","amount":4}]'::jsonb),
    (null, null, 'Kompot z suszu', 'Napój', 'Kompot z suszonych jabłek, śliwek i gruszek.', 'https://images.unsplash.com/photo-1544145945-f90425340c7e?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Susz wypłucz i zalej wodą.
- Gotuj 30 minut na małym ogniu.
- Dodaj cukier i goździki.
- Podawaj ciepły albo wystudzony.', '[{"name":"suszone jabłko","unit":"g","amount":100},{"name":"suszona śliwka","unit":"g","amount":80},{"name":"suszona gruszka","unit":"g","amount":80},{"name":"woda","unit":"ml","amount":1500},{"name":"cukier","unit":"g","amount":40},{"name":"goździk","unit":"szt.","amount":2}]'::jsonb),
    (null, null, 'Koktajl bananowy', 'Napój', 'Gęsty koktajl z banana, mleka i miodu.', 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Banana pokrój.
- Zblenduj z mlekiem i miodem.
- Dolej mleka, jeśli masa jest za gęsta.
- Podawaj od razu.', '[{"name":"banan","unit":"szt.","amount":1},{"name":"mleko","unit":"ml","amount":250},{"name":"miód","unit":"łyżka","amount":1}]'::jsonb),
    (null, null, 'Grzanki czosnkowe', 'Dodatek', 'Bagietka z masłem czosnkowym i natką.', 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=1200&q=80', '## Przygotowanie
- Masło wymieszaj z czosnkiem i natką.
- Posmaruj kromki bagietki.
- Piecz 8 minut w 200 stopniach.
- Podawaj ciepłe.', '[{"name":"bagietka","unit":"szt.","amount":1},{"name":"masło","unit":"g","amount":60},{"name":"czosnek","unit":"ząbek","amount":2},{"name":"natka pietruszki","unit":"łyżka","amount":2},{"name":"sól","unit":null,"amount":null}]'::jsonb);

create temporary table seed_admin_cookbooks (
    cookbook_key text primary key,
    title text not null,
    subtitle text not null,
    description text not null,
    title_color text not null
);

insert into seed_admin_cookbooks (
    cookbook_key, title, subtitle, description, title_color
) values
    ('sniadania', 'Poranne śniadania', 'Dziesięć śniadań na spokojny tydzień', 'Owsianki, jajka i pieczywo z kuchni admina. Każde danie jest publiczne i ma zdjęcie.', '#FFF4D6'),
    ('obiad', 'Domowy obiad', 'Dziesięć obiadów na rodzinny stół', 'Mięsa, ryby i zapiekanki. Okładką jest zdjęcie pierwszego przepisu w książce.', '#FFE4CC'),
    ('slodki', 'Słodki stół', 'Dziesięć deserów na wspólne popołudnie', 'Ciasta, lody i kremy do podania po obiedzie. Wszystkie przepisy należą do admina.', '#F8D5E4');

do $$
declare
    admin_user_id uuid := 'bda00f70-6f98-4a57-9da5-2f824ab9d302';
    current_dish record;
    category_id bigint;
    ingredients_raw text;
    inserted_count integer := 0;
    ready_count integer;
    book_count integer;
begin
    if not exists (select 1 from auth.users where id = admin_user_id) then
        raise exception 'User admin@pychaswiatowa.pl does not exist';
    end if;

    if to_regclass('public.recipes') is null
        or to_regclass('public.recipe_normalized_ingredients') is null
        or to_regclass('public.cookbooks') is null
        or to_regclass('public.cookbook_recipes') is null
        or to_regclass('public.categories') is null then
        raise exception 'Brak tabel wymaganych przez seed admina';
    end if;

    if (select count(*) from seed_admin_dishes) <> 50 then
        raise exception 'Seed admina musi zawierać 50 przepisów';
    end if;

    if (select count(*) from seed_admin_dishes where cookbook_key is null) <> 20 then
        raise exception 'Poza książkami musi zostać 20 przepisów admina';
    end if;

    if exists (
        select 1
        from seed_admin_cookbooks as book
        left join seed_admin_dishes as seeded
            on seeded.cookbook_key = book.cookbook_key
        group by book.cookbook_key
        having count(seeded.name) <> 10
            or count(distinct seeded.position_in_book) <> 10
            or min(seeded.position_in_book) <> 0
            or max(seeded.position_in_book) <> 9
    ) then
        raise exception 'Każda książka admina musi mieć 10 przepisów na pozycjach 0-9';
    end if;

    if exists (
        select 1
        from seed_admin_dishes as seeded
        left join public.categories as category
            on category.name = seeded.category_name
        where category.id is null
    ) then
        raise exception 'Brak kategorii dla części przepisów admina';
    end if;

    for current_dish in
        select *
        from seed_admin_dishes
        order by name
    loop
        if exists (
            select 1
            from public.recipes as recipe
            where recipe.user_id = admin_user_id
              and recipe.name = current_dish.name
              and recipe.deleted_at is null
        ) then
            continue;
        end if;

        select id into category_id
        from public.categories
        where name = current_dish.category_name
        limit 1;

        select '## Składniki' || E'\n' || string_agg(
            '- ' ||
            case
                when item.amount is null then ''
                when item.amount = trunc(item.amount) then trunc(item.amount)::integer::text || ' '
                else trim(to_char(item.amount, 'FM999990.99')) || ' '
            end ||
            case
                when item.unit is null then ''
                else item.unit || ' '
            end ||
            item.name,
            E'\n' order by raw.ordinality
        )
        into ingredients_raw
        from jsonb_array_elements(current_dish.items) with ordinality as raw(value, ordinality)
        cross join lateral jsonb_to_record(raw.value) as item(
            name text,
            unit text,
            amount numeric
        );

        insert into public.recipes (
            user_id,
            category_id,
            name,
            description,
            ingredients,
            steps,
            visibility,
            image_path
        ) values (
            admin_user_id,
            category_id,
            current_dish.name,
            current_dish.description,
            public.parse_text_to_jsonb(ingredients_raw),
            public.parse_text_to_jsonb(current_dish.steps_raw),
            'PUBLIC',
            current_dish.image_url
        );

        inserted_count := inserted_count + 1;
    end loop;

    update public.recipe_families as family
    set visibility = 'PUBLIC'
    from public.recipes as recipe
    join seed_admin_dishes as dish on dish.name = recipe.name
    where recipe.recipe_family_id = family.id
      and recipe.user_id = admin_user_id
      and recipe.deleted_at is null
      and family.visibility is distinct from 'PUBLIC';

    update public.recipes as recipe
    set image_path = seeded.image_url
    from seed_admin_dishes as seeded
    where recipe.user_id = admin_user_id
      and recipe.deleted_at is null
      and recipe.name = seeded.name
      and (
          recipe.image_path is null
          or btrim(recipe.image_path) = ''
          or recipe.image_path like 'https://images.unsplash.com/%'
      );

    update public.recipes as recipe
    set image_origin = coalesce(recipe.image_origin, 'significant_modification'),
        image_origin_locked = case
            when recipe.image_origin is null then false
            else recipe.image_origin_locked
        end,
        text_origin = coalesce(recipe.text_origin, 'human')
    from seed_admin_dishes as seeded
    where recipe.user_id = admin_user_id
      and recipe.deleted_at is null
      and recipe.name = seeded.name
      and nullif(btrim(coalesce(recipe.image_path, '')), '') is not null;

    insert into public.recipe_normalized_ingredients (recipe_id, items, updated_at)
    select recipe.id, seeded.items, now()
    from public.recipes as recipe
    join seed_admin_dishes as seeded on seeded.name = recipe.name
    where recipe.user_id = admin_user_id
      and recipe.deleted_at is null
    on conflict (recipe_id) do update
        set items = excluded.items,
            updated_at = excluded.updated_at;

    update public.recipes as recipe
    set normalized_ingredients_status = 'READY',
        normalized_ingredients_updated_at = now()
    from seed_admin_dishes as seeded
    where recipe.user_id = admin_user_id
      and recipe.deleted_at is null
      and recipe.name = seeded.name;

    update public.cookbooks as cookbook
    set subtitle = book.subtitle,
        description = book.description,
        title_color = book.title_color,
        is_published = true,
        is_promoted = false
    from seed_admin_cookbooks as book
    where lower(btrim(cookbook.title)) = lower(btrim(book.title));

    insert into public.cookbooks (
        title,
        subtitle,
        description,
        is_published,
        is_promoted,
        title_color,
        created_by
    )
    select
        book.title,
        book.subtitle,
        book.description,
        true,
        false,
        book.title_color,
        admin_user_id
    from seed_admin_cookbooks as book
    where not exists (
        select 1
        from public.cookbooks as cookbook
        where lower(btrim(cookbook.title)) = lower(btrim(book.title))
    );

    insert into public.cookbook_recipes (cookbook_id, recipe_id, position)
    select cookbook.id, recipe.id, seeded.position_in_book
    from seed_admin_cookbooks as book
    join public.cookbooks as cookbook
        on lower(btrim(cookbook.title)) = lower(btrim(book.title))
    join seed_admin_dishes as seeded
        on seeded.cookbook_key = book.cookbook_key
    join public.recipes as recipe
        on recipe.user_id = admin_user_id
       and recipe.name = seeded.name
       and recipe.deleted_at is null
    on conflict (cookbook_id, recipe_id) do nothing;

    update public.cookbooks as cookbook
    set cover_recipe_id = cover_recipe.id,
        cover_image_path = cover_recipe.image_path
    from seed_admin_cookbooks as book
    join seed_admin_dishes as seeded
        on seeded.cookbook_key = book.cookbook_key
       and seeded.position_in_book = 0
    join public.recipes as cover_recipe
        on cover_recipe.user_id = admin_user_id
       and cover_recipe.name = seeded.name
       and cover_recipe.deleted_at is null
    where lower(btrim(cookbook.title)) = lower(btrim(book.title))
      and (
          cookbook.cover_image_path is null
          or btrim(cookbook.cover_image_path) = ''
          or cookbook.cover_image_path like 'https://images.unsplash.com/%'
      );

    update public.cookbooks as cookbook
    set cover_image_origin = case
            when cookbook.cover_image_origin is null
                then case
                    when cookbook.cover_recipe_id is null then 'full_visualization'
                    else 'significant_modification'
                end
            else cookbook.cover_image_origin
        end,
        cover_image_origin_locked = case
            when cookbook.cover_image_origin is null then cookbook.cover_recipe_id is null
            else cookbook.cover_image_origin_locked
        end
    where nullif(btrim(coalesce(cookbook.cover_image_path, '')), '') is not null
      and exists (
          select 1
          from seed_admin_cookbooks as book
          where lower(btrim(cookbook.title)) = lower(btrim(book.title))
      );

    select count(*) into ready_count
    from public.recipes as recipe
    join seed_admin_dishes as seeded on seeded.name = recipe.name
    join public.recipe_normalized_ingredients as normalized
        on normalized.recipe_id = recipe.id
    where recipe.user_id = admin_user_id
      and recipe.deleted_at is null
      and recipe.visibility = 'PUBLIC'
      and recipe.normalized_ingredients_status = 'READY'
      and nullif(btrim(recipe.image_path), '') is not null
      and (
          recipe.image_path = seeded.image_url
          or recipe.image_path not like 'https://images.unsplash.com/%'
      );

    if ready_count <> 50 then
        raise exception 'Po seedzie admin nie ma 50 publicznych przepisów ze zdjęciem i statusem READY (jest %)', ready_count;
    end if;

    select count(*) into book_count
    from seed_admin_cookbooks as book
    join public.cookbooks as cookbook
        on lower(btrim(cookbook.title)) = lower(btrim(book.title))
    where cookbook.is_published = true
      and cookbook.is_promoted = false
      and char_length(btrim(cookbook.subtitle)) > 0
      and cookbook.title_color ~ '^#[0-9A-Fa-f]{6}$'
      and cookbook.cover_recipe_id is not null
      and nullif(btrim(cookbook.cover_image_path), '') is not null
      and (
          select count(*)
          from public.cookbook_recipes as link
          join public.recipes as recipe on recipe.id = link.recipe_id
          join seed_admin_dishes as seeded
              on seeded.name = recipe.name
             and seeded.cookbook_key = book.cookbook_key
          where link.cookbook_id = cookbook.id
            and recipe.user_id = admin_user_id
            and recipe.deleted_at is null
            and recipe.visibility = 'PUBLIC'
      ) = 10;

    if book_count <> 3 then
        raise exception 'Po seedzie brakuje trzech opublikowanych książek po 10 przepisów admina (jest %)', book_count;
    end if;

    raise notice 'Seed admina: dodano % nowych przepisów. Przepisy publiczne ze zdjęciem: %. Książki: %.',
        inserted_count, ready_count, book_count;
end $$;

drop table if exists seed_admin_dishes;
drop table if exists seed_admin_cookbooks;
