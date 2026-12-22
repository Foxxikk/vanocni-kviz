# Vánoční kvíz

Rodinný pubquiz pro 20 až 30 lidí. Otázky běží na televizi, týmy odpovídají z telefonu přes QR kód a jeden člověk moderuje.

| Stránka | Pro koho |
| --- | --- |
| `/` | zadání kódu, založení nového kvízu |
| `/platno/KOD` | televize nebo projektor |
| `/k/KOD` | telefon hráče, sem vede QR kód |
| `/moderator/KOD` | řízení hry, editor otázek, týmy a body |
| `/tisk/KOD` | plakát, kartičky na stoly a papírové odpovědní listy (A4) |

## Jak na to v den kvízu

1. Na počítači otevřete úvod a zvolte **Založit nový kvíz**. Odkaz moderátora si zkopírujte, kdo ho má, řídí hru.
2. V záložce **Otázky** doplňte Rodinné kolo a zapněte ho.
3. Na televizi otevřete plátno a klepněte na **Spustit plátno** (zapne zvuk).
4. Hráči naskenují QR. První u stolu založí tým, další se přidají.
5. Dál se jde jedním velkým tlačítkem dole, na počítači i mezerníkem.

Zkouška nanečisto se vrátí v záložce Týmy tlačítkem **Vrátit kvíz na začátek**.

## Vývoj

```bash
npm install
cp .env.example .env.local   # doplňte Postgres, tabulky vzniknou samy
npm run dev
node scripts/simulace.mjs http://localhost:3000   # odehraje celý večer: 8 týmů, 30 telefonů
```

Next.js 16, React 19, Postgres. Pravidla a bodování jsou v `lib/game.ts`, uznávání odpovědí v `lib/judge.ts`, výchozí otázky v `lib/questions.ts`, melodie v `lib/sound.ts`. Zadání je v `docs/PRD.md`.
