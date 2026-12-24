# PRD: Vánoční kvíz u Kolibů

22. 12. 2026, Daniel Koliba

## Shrnutí a cíle

Vánoční kvíz je hospodský kvíz do obýváku: otázky běží na televizi, týmy odpovídají z telefonu přes QR kód a hru řídí moderátor, nebo běží sama. Hotový musí být do Štědrého dne.

- Zahraje si 20 až 30 lidí v 5 až 8 týmech, aplikace unese 12 týmů.
- Od naskenování kódu ke hře to trvá do minuty, bez instalace a bez registrace.
- Celý večer zvládne jeden moderátor jedním tlačítkem, nebo se hra v auto modu obejde bez něj.
- Zapojí se i hráč, který telefon nemá nebo nechce.

## Kdo hraje a na čem

| Role | Zařízení | Co dělá |
| --- | --- | --- |
| Hráč | vlastní telefon | naskenuje QR, přidá se k týmu, píše odpovědi |
| Kapitán | telefon | založí tým, ukáže spoluhráčům QR týmu |
| Moderátor | notebook nebo telefon | čte otázky, posouvá hru, uznává sporné odpovědi |
| Plátno | televize nebo projektor | ukazuje QR, otázky, časomíru, pořadí, přehrává hudbu |

Celý tým sdílí jeden odpovědní list. Co napíše jeden, vidí ostatní.

## Průběh večera

1. **Připojení.** Na plátně svítí QR kód. Každý nový tým spustí na hladinu loďku ze skořápky.
2. **Úvod kola.** Moderátor představí téma, všichni se nadechnou.
3. **Otázky.** Velké písmo na klidné ploše, možnosti A až D. Dole je vidět, které týmy už odpověděly. K předchozím otázkám kola se jde vracet jako na papíře.
4. **Poslední minuta.** Odpočet, pak se listy uzavřou.
5. **Opravování.** Aplikace vyhodnotí odpovědi, moderátor projde zvýrazněné sporné případy.
6. **Odhalení.** Správné odpovědi jedna po druhé, u každé je vidět, kdo ji měl.
7. **Pořadí.** Loďky doplují na nové pozice. Po posledním kole se vynechá, aby zbylo napětí.
8. **Vyhlášení.** Třetí, druhé a první místo, při shodě bodů rozhodne rozstřel.

## Auto mod

V auto modu hraje opravdu každý, čas, body i čtení otázek obstará televize.

- **Start:** odpočet 90 s začne, jakmile se připojí nastavený počet týmů. Když všichni potvrdí, že jsou připravení, zkrátí se na 10 s.
- **Časovače:** každý krok má svůj čas, otázka ho dostane víc podle délky textu.
- **Nečeká se zbytečně:** jakmile odpoví všechny týmy, jede se za pár vteřin dál.
- **Hlas s emocemi:** televize čte otázky, odpovědi i vyhlášení. Na výběr je Jan, děda a dva ženské hlasy, nahrávky jsou součástí kvízu.
- **Přestávka:** v polovině večera, výchozích 5 minut, končí dřív, když jsou všichni zpátky.
- **Rozstřel:** při shodě na stupních vítězů se spustí sám.
- **Zásah:** pauza, přeskočení a převzetí řízení jsou kdykoli po ruce. Správné odpovědi zůstávají zakryté, aby mohl hrát i ten, kdo hru spustil.

## Vzhled

Otázky a body mají přednost. Perníková vesnička ve 3D zůstává na úvod, představení kola a vyhlášení, jinde je klidná tmavá plocha.

- Lišta týmů ukazuje, kdo odpověděl, a po odhalení kdo bere bod. Pořadí je velká tabulka.
- Možnosti A, B, C a D mají na televizi i na telefonu stejnou barvu písmene.
- Na telefonu je na každé obrazovce jedna věc k udělání a jedno velké tlačítko.
- Slabší počítač si sám ubere detaily. Kde 3D nejde, ukáže se obrázek vesničky.

## Pravidla a bodování

- Správná odpověď je za 1 bod.
- U odhadů bere nejbližší tým 3 body, druhý 2 a třetí 1. Stejně vzdálené tipy berou stejně.
- Moderátor může přidat bonusový nebo trestný bod.
- Psané odpovědi se uznávají bez ohledu na diakritiku, velikost písmen a drobný překlep. Poslední slovo má moderátor.
- Rozstřel je jeden odhad. Body nepřidává, jen rozhodne o pořadí.

## Funkce MVP

- **Plátno:** připojení přes QR, otázky, časomíra, hudba, odhalení, pořadí, vyhlášení
- **Psané odpovědi:** přepínač před startem, jinak se vybírá z A až D
- **Kdo to napsal?:** volitelné kolo, hráči před startem dopíšou větu o sobě, z vět se samo složí kolo a rodina hádá autory
- **Po stopách Čajanů:** rodinné kolo podle rodokmenu z matrik
- **Shrnutí vítězů:** body, nejsilnější kolo a kolikrát tým věděl odpověď jako jediný
- **Fotka týmu:** z telefonu do pořadí, na vyhlášení a na diplom, moderátor ji může smazat
- **Koledy** před startem a o přestávce, žádná z nich není v kole Poznej melodii
- **Reakce z telefonu** letí přes plátno u pořadí a vyhlášení
- **Ceny večera** před vyhlášením: nejrychlejší tým, unikátní odpovědi, nejlepší odhad, nejtěžší otázka
- **Odhalení** ukazuje, kolik týmů zvolilo kterou možnost, a zvýrazní jediný tým, který odpověď věděl
- **Pořadí** ukazuje posun o místa
- **Přestávka:** kód pro opozdilce a prodloužení o 2 minuty
- **Větší písmo** na telefonu
- **Obrázek s výsledkem** k poslání do rodinného chatu
- **Délka večera** (3, 5 nebo všechny otázky z kola) s odhadem, kdy se skončí, a **tempo** na tři stupně
- **Zkouška s roboty** z úvodní stránky
- **Klávesy na plátně:** mezerník pauza, šipky dopředu a zpět
- **Diplomy:** po vyhlášení se dají vytisknout pro každý tým
- **Telefon:** založení týmu, připojení přes QR týmu, odpovídání, výsledky se shrnutím týmu, práce při výpadku signálu
- **Auto mod:** hra bez moderátora podle počtu týmů a časovačů
- **Moderátor:** posun hry i o krok zpět, uznávání odpovědí, bonusy, čas navíc, zadání odpovědi za tým bez telefonu, návrat na začátek po zkoušce
- **Editor:** kola a otázky čtyř typů (výběr, psaná odpověď, pravda a lež, odhad), fotky, emoji, vlastní zvuk, vypnutí kola
- **Tisk:** plakát s QR, kartičky na stoly, papírové odpovědní listy

## Otázky

Kvíz má připravených 7 kol a 55 otázek, zhruba na 130 minut. Kratší večer vznikne vypnutím kola.

| Kolo | Typ | Otázek |
| --- | --- | --- |
| Vánoce u nás doma | výběr ze čtyř | 8 |
| Vánoce za hranicemi | psaná odpověď | 8 |
| Emoji kino | psaná odpověď | 8 |
| Poznej melodii | hudba | 8 |
| Pravda, nebo lež | dvě tlačítka | 10 |
| Co přinesl rok 2026 | mix | 8 |
| Velké odhady | číslo | 5 |
| Rodinné kolo | mix, vypnuté | 6 k doplnění |

Rodinné kolo je připravená kostra, odpovědi zná jen rodina. Hrají v něm i fotky.

## Technické řešení

- Next.js na Vercelu, databáze Postgres (Neon) ve Frankfurtu.
- Telefony se ptají na změnu zhruba jednou za vteřinu a data dostanou, jen když se něco změnilo.
- Pravidla i termíny hlídá server. Správná odpověď neodejde na telefon ani na plátno dřív než při odhalení.
- Auto mod nemá proces na pozadí. Hodiny jsou v databázi a krok provede první zařízení, které se po termínu zeptá, vždy jen jednou.
- Moderátor se nepřihlašuje, řídí hru přes tajný odkaz. Kdo ho má, vidí odpovědi.
- Neukládají se žádné osobní údaje kromě přezdívky a nahraných fotek.

## Rizika a záložní plán

| Riziko | Co s tím |
| --- | --- |
| Vypadne wifi | telefon odpověď podrží a odešle po návratu, hráči mohou na data |
| Televize nemá prohlížeč | notebook přes HDMI, plátno je obyčejná stránka |
| Vybitý telefon | papírový list, moderátor odpověď vepíše |
| Moderátor přijde o zařízení | odkaz moderátora otevře na jiném |
| Televize nehraje zvuk | melodii přehraje i zařízení moderátora |

## Co je mimo MVP

- Účty, archiv kvízů a sdílení otázek mezi rodinami
- Hraní na dálku přes videohovor
- Generování otázek umělou inteligencí
- Bonus za rychlost odpovědi
