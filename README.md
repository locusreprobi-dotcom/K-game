# Kaptury

Gra 1v1 w przeglądarce, z dwoma trybami. Tryb wybiera się w pokoju albo przed treningiem z botem.

**Twierdza.** Zaczynasz z samą wieżą i spichlerzem na otwartej mapie z siedmioma krainami. Ludzie sami przychodzą do zamku i sami znajdują pracę w chatach drwali, na farmach i w kamieniołomie. Na widocznej siatce stawiasz też mury, bramy, baszty, koszary i chaty, zajmujesz wioski, których mieszkańcy noszą Ci zboże i drewno, a mury rywala kruszysz taranem. Domy, jaskinie bestii i budynki można zburzyć. Partia trwa do śmierci króla. To pierwsza wersja, kolejne dodatki są w planie. Łuczników wysyłasz na mury prawym przyciskiem, schodów nie potrzeba, a rywal może wejść na nie po drabinie albo rozbić je taranem. Przy każdym zamku mieszkają dwa jamniczki, które można pogłaskać.

**Kaptury.** Zbieraj zboże i drewno, najmuj ludzi, zajmuj wioski i walcz. Każdy z was ukrywa króla wśród kapturów: wygrywa ten, kto pierwszy znajdzie i pokona króla rywala. Stawiaj strażnice, mury i wilcze doły, rozbudowuj zamek, szukaj skrzyń i kamiennych kręgów, uważaj na wilki i trolle. Armia liczy do 40 osób, a z największym zamkiem do 70. Partia trwa zwykle 12–16 minut.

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
| `npm run balance -- 200` | 200 meczów bota z botem i statystyki; `-- 40 0 light heavy` sprawdza nierówne szanse, a `-- 20 0 even even siege` tryb Twierdza |
| `python3 scripts/levels.py` | wyrównanie głośności po dodaniu dźwięków |
| `npm run build` | kontrola typów i wersja produkcyjna w `dist/` |

- `shared/` – zasady, mapa, bot i pokój. Czysta logika, bez grafiki i sieci.
- `shared/map.ts` – dwie krainy: dolina Kapturów i otwarta kraina Twierdzy.
- `shared/siege.ts` – zasady Twierdzy, `shared/warlord.ts` – jej bot, `client/src/world/strong.ts` – jej modele, `client/src/world/details.ts` – drobiazgi krajobrazu, `client/src/world/trades.ts` – kto co robi i gdzie stoi, `client/src/world/life.ts` – życie wiosek.
- `shared/config.ts` – **wszystkie liczby decydujące o balansie**.
- `server/` – strona i WebSocket.
- `client/gallery.html` – galeria modeli, przy włączonym `npm run dev` pod adresem http://localhost:5173/gallery.html.
- `client/` – Three.js, interfejs i dźwięk. Teksty są w `client/src/text.ts` i `screens.ts`, a ich angielskie wersje w `client/src/en.ts`. Język zmienia się w menu, domyślny jest polski.

Dźwięk: `client/public/audio/`, z podziałem na `music`, `ambient`, `sfx` i `voice` (angielskie głosy w `voice/en`). Dobór utworów i ich głośność są na początku `client/src/music.ts`, a efekty w `client/src/sfx.ts`.

Decyzje projektowe opisuje [DECISIONS.md](DECISIONS.md), źródła dźwięków [CREDITS.md](CREDITS.md).
