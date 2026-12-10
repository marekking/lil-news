#!/usr/bin/env python3
"""
Lil' news — Daily Content Engine.

Pobiera świeże artykuły z darmowych źródeł RSS (PL + EN),
wybiera 7 najbardziej zróżnicowanych i wartościowych tematów dla 15–18-latki
za pomocą Gemini API i zapisuje gotowe wydanie do docs/data/YYYY-MM-DD.json.
"""

from __future__ import annotations

import concurrent.futures
import datetime as dt
import html
import json
import os
import re
import sys
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import feedparser
import requests
from google import genai
from google.genai import types

ROOT_DIR = Path(__file__).resolve().parent.parent
SOURCES_PATH = ROOT_DIR / "engine" / "sources.json"
DATA_DIR = ROOT_DIR / "docs" / "data"
ARCHIVE_DAYS = 14
MAX_ITEMS_PER_SOURCE = 4
USER_AGENT = "LilNewsBot/1.0 (+https://github.com/lil-news)"


def strip_html(text: str) -> str:
    clean = re.sub(r"<[^>]+>", " ", text or "")
    clean = html.unescape(clean)
    return re.sub(r"\s+", " ", clean).strip()


def fetch_source(source: dict[str, str]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    try:
        resp = requests.get(
            source["url"],
            timeout=12,
            headers={"User-Agent": USER_AGENT},
        )
        resp.raise_for_status()
        parsed = feedparser.parse(resp.content)
        for entry in parsed.entries[:MAX_ITEMS_PER_SOURCE]:
            title = strip_html(entry.get("title", ""))
            link = (entry.get("link") or "").strip()
            summary = strip_html(
                entry.get("summary")
                or entry.get("description")
                or ""
            )
            if not title or not link or len(title) < 15:
                continue
            # Odrzucaj linki prowadzące tylko do strony głównej lub pustej sekcji
            parsed_url = urlparse(link)
            path_clean = parsed_url.path.strip("/")
            if not path_clean or len(path_clean) < 12:
                continue
            items.append(
                {
                    "source": source["name"],
                    "lang": source["lang"],
                    "category_hint": source["category"],
                    "title": title,
                    "url": link,
                    "snippet": summary[:600],
                }
            )
    except Exception as exc:  # noqa: BLE001
        print(f"[WARN] Nie udało się pobrać {source['name']}: {exc}", file=sys.stderr)
    return items


def load_recent_urls(days: int = 7) -> set[str]:
    urls: set[str] = set()
    index_path = DATA_DIR / "index.json"
    if not index_path.exists():
        return urls
    try:
        index_data = json.loads(index_path.read_text(encoding="utf-8"))
        for date_str in index_data.get("dates", [])[:days]:
            edition_path = DATA_DIR / f"{date_str}.json"
            if edition_path.exists():
                edition = json.loads(edition_path.read_text(encoding="utf-8"))
                for art in edition.get("articles", []):
                    if art.get("url"):
                        urls.add(art["url"])
    except Exception as exc:  # noqa: BLE001
        print(f"[WARN] Błąd odczytu historii wydań: {exc}", file=sys.stderr)
    return urls


def build_prompt(candidates: list[dict[str, Any]], today_str: str) -> str:
    return f"""Jesteś redaktorem naczelnym aplikacji "Lil' news" — codziennej porcji 7 mądrych, otwierających oczy artykułów dla bystrej 15-letniej licealistki w Polsce (wiek 15–18 lat).

Dzisiejsza data: {today_str}

Z poniższej listy kandydatów (z darmowych źródeł PL i EN) wybierz dokładnie 7 NAJCIEKAWSZYCH, najbardziej zróżnicowanych artykułów.

ZASADY SELEKCJI:
1. Dokładnie 7 artykułów — każdy z INNEJ kategorii z listy:
   nauka, technologia, swiat, gospodarka, kraj, ekologia, historia, sztuka, muzyka, sport, psychologia.
2. Proporcja języków: 3 lub 4 artykuły polskojęzyczne ("pl") oraz 3 lub 4 anglojęzyczne ("en").
3. Odrzucaj clickbait, plotki, krótkie depesze bez wartości i partyjne przepychanki. W polityce i gospodarce wybieraj tematy, które tłumaczą mechanizmy, trendy i szerszy obraz świata.
4. Dla każdego wybranego artykułu podaj DOKŁADNE "candidate_id" z listy kandydatów (nie wymyślaj własnych URL-i — silnik sam podepnie dokładny link do artykułu na podstawie candidate_id).

ZASADY PISANIA STRESZCZEŃ (BARDZO WAŻNE):
- Język: naturalna, współczesna polszczyzna dla ambitnej 15–18-latki. Zero tonu nauczycielskiego ("warto pamiętać, że...") i zero sztucznego slangu na siłę. Pisz jak ciekawy, inteligentny znajomy albo dobry magazyn popularnonaukowy.
- Tytuł: intrygujący, klarowny, po polsku (nawet jeśli oryginał jest po angielsku).
- Hook (1 zdanie): mocny haczyk wyjaśniający, dlaczego ten temat jest w ogóle ciekawy lub ważny.
- Streszczenie: tablica 2 do 4 konkretnych akapitów po polsku (łącznie ok. 120–200 słów). Czytelnik przed kliknięciem w oryginał ma naprawdę zrozumieć, o co chodzi i jakie jest tło.
- Glossary (opcjonalnie): jeśli w tekście pojawia się trudniejsze pojęcie (np. ekonomiczne, naukowe, geopolityczne), dodaj jedno krótkie wyjaśnienie (term + definition); jeśli nie ma takiej potrzeby, ustaw null.

Zwróć wyłącznie poprawny JSON zgodny ze schematem:
{{
  "date": "{today_str}",
  "editorial_note": "Jedno krótkie, ciepłe zdanie na dzień dobry zapowiadające dzisiejszą siódemkę",
  "articles": [
    {{
      "candidate_id": "c12",
      "id": "slug-lub-unikalny-id",
      "category": "nauka|technologia|swiat|gospodarka|kraj|ekologia|historia|sztuka|muzyka|sport|psychologia",
      "title": "Polski tytuł",
      "hook": "Jednozdaniowy haczyk",
      "paragraphs": ["Akapit 1...", "Akapit 2...", "Akapit 3..."],
      "read_time_min": 4,
      "glossary": {{ "term": "Pojęcie", "definition": "Krótkie wyjaśnienie" }}
    }}
  ]
}}

LISTA KANDYDATÓW:
{json.dumps(candidates, ensure_ascii=False)}
"""


def update_index(today_str: str) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    edition_files = sorted(
        [
            p.stem
            for p in DATA_DIR.glob("????-??-??.json")
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", p.stem)
        ],
        reverse=True,
    )
    if today_str not in edition_files:
        edition_files.insert(0, today_str)

    # Zachowujemy ostatnie ARCHIVE_DAYS wydań, starsze pliki usuwamy
    kept = edition_files[:ARCHIVE_DAYS]
    for old_date in edition_files[ARCHIVE_DAYS:]:
        old_path = DATA_DIR / f"{old_date}.json"
        if old_path.exists():
            old_path.unlink()

    index_payload = {
        "latest": kept[0],
        "dates": kept,
        "updated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
    }
    (DATA_DIR / "index.json").write_text(
        json.dumps(index_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def main() -> int:
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        print("BŁĄD: Brak zmiennej środowiskowej GEMINI_API_KEY.", file=sys.stderr)
        return 1

    config = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    sources = config["sources"]
    recent_urls = load_recent_urls(days=7)

    print(f"Pobieranie RSS z {len(sources)} źródeł...")
    candidates: list[dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for batch in pool.map(fetch_source, sources):
            for item in batch:
                if item["url"] not in recent_urls:
                    candidates.append(item)

    print(f"Zebrano {len(candidates)} świeżych kandydatów.")
    if len(candidates) < 7:
        print("BŁĄD: Za mało kandydatów z RSS.", file=sys.stderr)
        return 1

    shortlist = candidates[:90]
    candidate_map: dict[str, dict[str, Any]] = {}
    for idx, item in enumerate(shortlist, start=1):
        cid = f"c{idx}"
        item["candidate_id"] = cid
        candidate_map[cid] = item

    today_str = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    prompt = build_prompt(shortlist, today_str)

    client = genai.Client(api_key=api_key)
    model_name = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
    print(f"Generowanie wydania na {today_str} modelem {model_name}...")

    response = client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.6,
        ),
    )

    edition = json.loads(response.text)
    raw_articles = edition.get("articles", [])
    if len(raw_articles) != 7:
        raise ValueError(
            f"Oczekiwano 7 artykułów, otrzymano {len(raw_articles)}"
        )

    # Twarde podpięcie dokładnego linku artykułu, źródła i języka z RSS po candidate_id
    verified_articles: list[dict[str, Any]] = []
    for art in raw_articles:
        cid = art.pop("candidate_id", None)
        src = candidate_map.get(cid)
        if not src:
            raise ValueError(f"Model zwrócił nieznane candidate_id: {cid}")
        art["url"] = src["url"]
        art["source"] = src["source"]
        art["lang"] = src["lang"]
        verified_articles.append(art)
    edition["articles"] = verified_articles

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    out_path = DATA_DIR / f"{today_str}.json"
    out_path.write_text(
        json.dumps(edition, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    update_index(today_str)
    print(f"Gotowe! Zapisano {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
