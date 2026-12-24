# Kaptury

Gra 1v1 w przeglądarce. Zbieraj zboże i drewno, najmuj ludzi, zajmuj wioski i walcz. Każdy z was ukrywa króla wśród kapturów: wygrywa ten, kto pierwszy znajdzie i pokona króla rywala. Stawiaj strażnice, mury i wilcze doły, rozbudowuj zamek, szukaj skrzyń i kamiennych kręgów, uważaj na wilki i trolle. Armia liczy do 40 osób, a z największym zamkiem do 70. Partia trwa zwykle 12–16 minut.

**Gdy jedno z was gra lepiej,** ustawcie w pokoju „Trudniej” jednej osobie, a „Łatwiej” drugiej. W treningu z botem wybierasz to przed startem.

**Jakość obrazu** zmienisz w ustawieniach. „Ultra” dodaje głębię ostrości, snopy światła, odbicia w wodzie i gęstszą trawę, więc potrzebuje mocnej karty graficznej.

![Dolina](reference/gra.jpg)

## Uruchomienie

Potrzebny jest [Node.js](https://nodejs.org) 22.18 lub nowszy.

```sh
npm install
npm run play
```

Otwórz http://localhost:3000. Na Windowsie wystarczy dwukrotnie kliknąć `graj.bat`.

## Gra przez internet

**Najprościej, dziś wieczorem.** Jedna osoba uruchamia grę u siebie i wystawia ją tunelem Cloudflare, bez konta:

```sh
winget install --id Cloudflare.cloudflared
cloudflared tunnel --url http://localhost:3000
```

Cloudflared wypisze adres `https://….trycloudflare.com`. **Oboje otwórzcie grę pod tym adresem**, potem jedno wybiera „Zagraj z kimś” i wysyła link z pokoju. `graj-online.bat` robi to jednym kliknięciem. Adres działa, dopóki okno jest otwarte.

**Na stałe.** Jeden proces Node obsługuje stronę i WebSocket na porcie z `PORT`, więc wystarczy dowolny hosting z Dockerem lub Node. W repozytorium jest `Dockerfile` i `render.yaml`. Pokoje żyją w pamięci: używaj jednej instancji, a restart serwera kończy trwające partie.

## Dla programisty

| Polecenie | Działanie |
| --- | --- |
| `npm run dev` | serwer (3000) i klient z odświeżaniem na żywo (5173) |
| `npm test` | zasady, tajność i połączenia |
| `npm run balance -- 200` | 200 meczów bota z botem i statystyki; `-- 40 0 light heavy` sprawdza nierówne szanse |
| `python3 scripts/levels.py` | wyrównanie głośności po dodaniu dźwięków |
| `npm run build` | kontrola typów i wersja produkcyjna w `dist/` |

- `shared/` – zasady, mapa, bot i pokój. Czysta logika, bez grafiki i sieci.
- `shared/config.ts` – **wszystkie liczby decydujące o balansie**.
- `server/` – strona i WebSocket.
- `client/gallery.html` – galeria modeli, przy włączonym `npm run dev` pod adresem http://localhost:5173/gallery.html.
- `client/` – Three.js, interfejs i dźwięk. Teksty są w `client/src/text.ts` i `screens.ts`.

Dźwięk: `client/public/audio/`, z podziałem na `music`, `ambient` i `sfx`. Dobór utworów i ich głośność są na początku `client/src/music.ts`, a efekty w `client/src/sfx.ts`.

Decyzje projektowe opisuje [DECISIONS.md](DECISIONS.md), źródła dźwięków [CREDITS.md](CREDITS.md).
