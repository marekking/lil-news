# Lil' news — 7 rzeczy, które dziś warto wiedzieć

Lekka aplikacja PWA (iOS + Android) dostarczająca codziennie o 6:00 rano **7 mądrych, zróżnicowanych artykułów** (miks źródeł PL i EN) ze streszczeniami po polsku, archiwum 14 dni oraz lokalną biblioteką „Na później” z kategoriami i notatkami.

## Jak wdrożyć na GitHubie (ok. 5 minut, 0 zł)

### Krok 1: Wrzuć pliki na GitHuba
1. Utwórz nowe repozytorium na GitHubie (np. `lil-news`, publiczne — wtedy GitHub Pages jest darmowe; nie ma tu żadnych prywatnych danych, tylko artykuły z sieci).
2. Wgraj cały folder `lil-news` do repozytorium (`git push` albo wrzutka plików przez przeglądarkę).

### Krok 2: Dodaj klucz Gemini API
1. Pobierz darmowy klucz API z [Google AI Studio](https://aistudio.google.com/apikey).
2. W repozytorium na GitHubie wejdź w **Settings → Secrets and variables → Actions → New repository secret**.
3. Nazwa: `GEMINI_API_KEY`, wartość: Twój klucz.

### Krok 3: Włącz GitHub Pages
1. Wejdź w **Settings → Pages**.
2. W sekcji **Build and deployment → Source** wybierz **Deploy from a branch**.
3. Wybierz gałąź `main` oraz folder `/docs` i kliknij **Save**.
4. Po ok. 1 minucie aplikacja będzie dostępna pod adresem:
   `https://<twoj-login>.github.io/lil-news/`

### Krok 4: Przetestuj pierwsze automatyczne wydanie
1. Wejdź w zakładkę **Actions → Generuj codzienne wydanie Lil' news**.
2. Kliknij **Run workflow** — po ok. 30 sekundach w `docs/data/` pojawi się dzisiejsze świeże wydanie, a od jutra będzie się generować samo codziennie rano.

### Krok 5: Dodaj na telefony (iOS i Android)
* **iPhone (Lila):** Otwórz link w Safari → kliknij ikonę **Udostępnij** (kwadrat ze strzałką w górę) → **Do ekranu początkowego** → **Dodaj**.
* **Android (Ty i żona):** Otwórz link w Chrome → menu `⋮` → **Dodaj do ekranu głównego / Zainstaluj aplikację**.

## Jak edytować źródła?
Wszystkie ~45 darmowych źródeł RSS znajdziesz w pliku `engine/sources.json`. Wystarczy dopisać lub usunąć wpis i zapisać zmiany na GitHubie.
