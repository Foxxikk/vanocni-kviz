# PRD: Vánoční rodinný kvíz

22. 12. 2026, Daniel Koliba

## Shrnutí a cíle

Vánoční kvíz je hospodský kvíz do obýváku: otázky běží na televizi, týmy odpovídají z telefonu přes QR kód a jeden člověk moderuje. Hotový musí být do Štědrého dne.

- Zahraje si 20 až 30 lidí v 5 až 8 týmech, aplikace unese 12 týmů.
- Od naskenování kódu ke hře to trvá do minuty, bez instalace a bez registrace.
- Celý večer zvládne jeden moderátor jedním tlačítkem.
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
2. **Úvod kola.** Moderátor představí téma, týmy mohou vsadit žolíka.
3. **Otázky.** Plamínek na loďce se rozsvítí, když tým odpověděl. K předchozím otázkám kola se jde vracet jako na papíře.
4. **Poslední minuta.** Odpočet, pak se listy uzavřou.
5. **Opravování.** Aplikace vyhodnotí odpovědi, moderátor projde zvýrazněné sporné případy.
6. **Odhalení.** Správné odpovědi jedna po druhé, u každé je vidět, kdo ji měl.
7. **Pořadí.** Loďky doplují na nové pozice. Po posledním kole se vynechá, aby zbylo napětí.
8. **Vyhlášení.** Třetí, druhé a první místo, při shodě bodů rozhodne rozstřel.

## Pravidla a bodování

- Správná odpověď je za 1 bod.
- U odhadů bere nejbližší tým 3 body, druhý 2 a třetí 1. Stejně vzdálené tipy berou stejně.
- Každý tým má na večer jednoho žolíka, který zdvojnásobí body z celého kola. Vsadit ho musí před první otázkou.
- Moderátor může přidat bonusový nebo trestný bod.
- Psané odpovědi se uznávají bez ohledu na diakritiku, velikost písmen a drobný překlep. Poslední slovo má moderátor.
- Rozstřel je jeden odhad. Body nepřidává, jen rozhodne o pořadí.

## Funkce MVP

- **Plátno:** připojení přes QR, otázky, časomíra, hudba, odhalení, závod loděk, vyhlášení
- **Telefon:** založení týmu, připojení přes QR týmu, odpovídání, žolík, výsledky, práce při výpadku signálu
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
