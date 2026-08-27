# Dyżurnik

Grafik dyżurów dla oddziału: 30 osób, etaty, prośby, doby, **6 stanowisk na dniu i 5 na nocy**. Działa w przeglądarce. Opcjonalnie synchronizuje się przez Supabase.

```bash
git clone https://github.com/HaMikyu/dlaKacpra.git
cd dlaKacpra
npm install
npm run dev
```

Otwórz [http://localhost:5173](http://localhost:5173).

1. **Wczytaj przykładowy oddział** — 30 osób i zestaw próśb.
2. **Ułóż grafik** — solver obsadza 6/5, szanuje twarde prośby, doby (dzień+noc) i odpoczynek po dobie.
3. Klik w komórkę zmienia D → N → 24 → wolne. Shift+klik blokuje komórkę przed kolejnym układaniem.
4. CSV / druk — gotowa tabelka dla oddziałowej.

## Supabase (wspólny grafik)

1. Nowy projekt na [supabase.com](https://supabase.com).
2. SQL Editor → wklej `supabase/schema.sql` → Run.
3. Project Settings → API → **Project URL** i **anon public** key.
4. W apce: Ustawienia → wklej URL i klucz → **Zapisz i synchronizuj**.
5. Kolega: te same URL + klucz + kod oddziału (`ODDZIAL-......`) → Dołącz.

Bez Supabase wszystko zostaje w `localStorage`.

## Zasady solvera

- 11 stanowisk / dobę = 6 dzień + 5 noc.
- Doba zajmuje oba i liczy się jako **jeden** dyżur osoby.
- Po dobie następny dzień wolny. Po nocy nie ma dnia/doby (brak przerwy).
- Etatowcy dociągają do celu dyżurów (albo „auto” z godzin miesiąca).
- Luźni wypełniają resztę.
- Twarde prośby solver stara się utrzymać. Miękkie są punktowane.

Luty 28 dni × 11 = **308** stanowisk, 30 dni = **330**, 31 dni = **341**.
