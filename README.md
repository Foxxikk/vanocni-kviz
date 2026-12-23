# Vánoční kvíz u Kolibů

Rodinný pubquiz pro 20 až 30 lidí. Otázky běží na televizi, týmy odpovídají z telefonu přes QR kód. Hru řídí moderátor, nebo běží sama.

| Stránka | Pro koho |
| --- | --- |
| `/` | zadání kódu, založení nového kvízu |
| `/platno/KOD` | televize nebo projektor |
| `/k/KOD` | telefon hráče, sem vede QR kód |
| `/moderator/KOD` | řízení hry, editor otázek, týmy a body |
| `/tisk/KOD` | plakát, kartičky na stoly a papírové odpovědní listy (A4) |
| `/diplom/KOD` | diplomy pro týmy, po vyhlášení (A4) |

## Jak na to v den kvízu

1. Na počítači otevřete úvod a zvolte **Hra běží sama**, nebo **S moderátorem**. Přepnout to jde i později. Odkaz moderátora si zkopírujte, kdo ho má, řídí hru.
2. Vedle nastavení času zvolte, jestli chcete i psané odpovědi a kolo Kdo to napsal?. Vlastní otázky přidáte v záložce **Otázky**.
3. Na televizi otevřete plátno a klepněte na **Spustit plátno** (zapne zvuk).
4. Hráči naskenují QR. První u stolu založí tým, další se přidají.
5. S moderátorem se jde dál jedním velkým tlačítkem dole, na počítači i mezerníkem. V auto modu nastavte počet týmů a hra se rozjede sama.

Na plátně funguje klávesnice: mezerník pauza, šipky dopředu a zpět. Celou hru si projdete z úvodu tlačítkem **Vyzkoušet nanečisto s roboty**.

Zkouška nanečisto se vrátí v záložce Týmy tlačítkem **Vrátit kvíz na začátek**.

## Hlas moderátorky

Nahrávky jsou hotové v `public/hlas`, kvíz žádnou službu nevolá. Upravená nebo nová otázka nahrávku nemá, zobrazí se jen jako text. Hlášky podle dění ve hře jsou v `lib/hlas.ts` (QUIPS). Dohrát chybějící věty umí `scripts/hlas/nahraj.py`, Emu pak zklidní `scripts/hlas/pauzy.py` (návod je v souboru), výslovnost čísel a cizích jmen je v `scripts/hlas/vyslovnost.json`. Ema pochází z modelu OmniVoice (CC BY-NC, jen pro nekomerční použití), Klára a Tereza ze Supertonic 3 (OpenRAIL).

## Vývoj

```bash
npm install
cp .env.example .env.local   # doplňte Postgres, tabulky vzniknou samy
npm run dev
node scripts/simulace.mjs http://localhost:3000   # odehraje celý večer: 8 týmů, 30 telefonů
node scripts/simulace-auto.mjs http://localhost:3000   # krátký kvíz bez moderátora
```

Next.js 16, React 19, three.js, Postgres. Pravidla a bodování jsou v `lib/game.ts`, uznávání odpovědí v `lib/judge.ts`, výchozí otázky v `lib/questions.ts`, melodie v `lib/sound.ts`, auto mod v `lib/auto.ts`, 3D scéna v `lib/scene`. Obrázky v `public/art` jsou vyrenderované ze stejných modelů (`scripts/atelier`). Zadání je v `docs/PRD.md`.
