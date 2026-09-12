# Reference corpus validation report

- **Source:** `C:\Users\DELL\Desktop\RUYA-DATA`
- **Artifacts:** `C:\Users\DELL\Desktop\RUYA\data\references`
- **Run:** 2026-09-12T04:17:05.287Z → 2026-09-12T04:17:38.543Z (33.3s)
- **Mode:** import
- **Embedder:** MOCK / `ruya-local-hash-v1` — local hashing embedder, not a semantic model
- **Embedding mode:** none

## Totals

| Measure | Value |
| --- | --- |
| Files discovered | 16 |
| Successfully processed | 16 |
| Failed | 0 |
| Duplicates (not indexed twice) | 0 |
| Excluded from RAG (literary only) | 3 |
| Source bytes | 8,080,231 |
| Clean characters | 7,455,223 |
| Total chunks | 3,679 |
| Average chunk size (tokens) | 603 |
| Documents ready for RAG | 13 |
| Documents awaiting embeddings | 16 |

## Languages detected

| Language | Documents |
| --- | --- |
| en | 14 |
| sv | 1 |
| de | 1 |

## Categories

| Category | Documents |
| --- | --- |
| Dream interpretation (`dream_interpretation`) | 11 |
| Occult (historical) (`occult_historical`) | 7 |
| Fortune telling (`fortune_telling`) | 6 |
| Omens (`omens`) | 5 |
| Psychology (`psychology`) | 4 |
| Dreams & psychology (`dreams_psychology`) | 3 |
| Literary only (excluded from RAG) (`literary_only`) | 3 |
| Cartomancy (`cartomancy`) | 2 |
| Signs & synchronicities (`signs_synchronicity`) | 2 |
| Folklore (`folklore`) | 1 |
| Mythology (`mythology`) | 1 |
| Palmistry (`palmistry`) | 1 |
| Precognition (`precognition`) | 1 |

## Source quality

| Quality | Documents |
| --- | --- |
| HIGH | 8 |
| LOW | 3 |
| MEDIUM | 5 |

## Books

| Title | Author | Lang | Categories | Quality | Chunks | RAG | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Delusion and Dream : an Interpretation in the Light of … | Sigmund Freud | en | dreams_psychology, psychology, dream_interpretation | MEDIUM | 162 | yes | EMBEDDING_PENDING |
| Den tillförlitligaste Drömboken: Med öfwer 100 roliga f… | Unknown | sv | dream_interpretation | HIGH | 41 | yes | EMBEDDING_PENDING |
| Die Traumdeutung | Sigmund Freud | de | dream_interpretation, dreams_psychology, psychology | MEDIUM | 752 | yes | EMBEDDING_PENDING |
| Fortunes and dreams | Astra Cielo | en | dream_interpretation, fortune_telling, cartomancy, occult_historical | HIGH | 101 | yes | EMBEDDING_PENDING |
| Guide to Fortune-Telling by Dreams | Anonymous | en | dream_interpretation, fortune_telling, omens, occult_historical | HIGH | 10 | yes | EMBEDDING_PENDING |
| How to tell fortunes | Aaron A. Warford | en | fortune_telling, cartomancy, omens, signs_synchronicity, occult_historical | HIGH | 73 | yes | EMBEDDING_PENDING |
| Ten Thousand Dreams Interpreted; Or, What's in a Dream | Gustavus Hindman Miller | en | dream_interpretation, fortune_telling, omens, occult_historical | HIGH | 413 | yes | EMBEDDING_PENDING |
| The Celtic Twilight | W. B. Yeats | en | folklore, mythology | MEDIUM | 112 | yes | EMBEDDING_PENDING |
| The Golden Wheel Dream-book and Fortune-teller | Felix Fontaine | en | dream_interpretation, fortune_telling, omens, signs_synchronicity, occult_historical | HIGH | 255 | yes | EMBEDDING_PENDING |
| The Heart Line: A Drama of San Francisco | Unknown | en | literary_only | LOW | — | **no** | EMBEDDING_PENDING |
| The interpretation of dreams and moles, with other curi… | Anonymous | en | dream_interpretation, palmistry, occult_historical | HIGH | 12 | yes | EMBEDDING_PENDING |
| The Interpretation of Dreams | Sigmund Freud | en | dream_interpretation, psychology, dreams_psychology | MEDIUM | 641 | yes | EMBEDDING_PENDING |
| The Junior Classics, Volume 5: Stories that never grow old | Unknown | en | literary_only | LOW | — | **no** | EMBEDDING_PENDING |
| The Secret of Dreams | Yacki Raizizun | en | dream_interpretation, psychology, precognition | MEDIUM | 19 | yes | EMBEDDING_PENDING |
| The Silver Domino; Or, Side Whispers, Social and Literary | Marie Corelli | en | literary_only | LOW | — | **no** | EMBEDDING_PENDING |
| The Witches' Dream Book; and Fortune Teller | A. H. Noe | en | dream_interpretation, occult_historical, fortune_telling, omens | HIGH | 151 | yes | EMBEDDING_PENDING |

## Excluded from the retrieval index

Kept in the library, but not indexed — these carry no reference value and would otherwise pollute retrieval.

- `The Heart Line A Drama of San Francisco.txt` — Narrative fiction or literary prose with no reference value
- `The Junior Classics, Volume 5 Stories that never grow old.txt` — Narrative fiction or literary prose with no reference value
- `The Silver Domino; Or, Side Whispers, Social and Literary.txt` — Narrative fiction or literary prose with no reference value

## Suspicious or damaged sources

None. Every source decoded cleanly and produced text above the floor.

## Chunking detail

| File | Strategy | Chapters | Sections | Chunks | Avg tokens | Clean chars |
| --- | --- | --- | --- | --- | --- | --- |
| Delusion and Dream  an Interpretation in the Light of Psychoanalysis of Gradiva.txt | `chapters-and-sections` | 5 | 23 | 162 | 597 | 318,691 |
| Den tillförlitligaste Drömboken Med öfwer 100 roliga figurer.txt | `flat` | 1 | 1 | 41 | 668 | 91,979 |
| Die Traumdeutung.txt | `flat` | 1 | 9 | 752 | 593 | 1,457,005 |
| Fortunes and dreams.txt | `flat` | 1 | 68 | 101 | 616 | 217,318 |
| Guide to Fortune-Telling by Dreams.txt | `flat` | 1 | 1 | 10 | 613 | 20,555 |
| How to tell fortunes.txt | `flat` | 1 | 8 | 73 | 628 | 155,448 |
| Ten Thousand Dreams Interpreted; Or, What's in a Dream.txt | `dictionary-entries` | 48 | 281 | 413 | 595 | 889,040 |
| The Celtic Twilight.txt | `flat` | 1 | 42 | 112 | 530 | 205,348 |
| The Golden Wheel Dream-book and Fortune-teller.txt | `chapters-and-sections` | 9 | 51 | 255 | 632 | 547,853 |
| The Heart Line A Drama of San Francisco.txt | `flat` | 2 | 63 | 407 | 639 | 869,732 |
| The interpretation of dreams and moles, with other curious matters, relating to love and courtship.txt | `flat` | 1 | 6 | 12 | 619 | 26,367 |
| The Interpretation of Dreams.txt | `flat` | 1 | 33 | 641 | 580 | 1,214,669 |
| The Junior Classics, Volume 5 Stories that never grow old.txt | `flat` | 2 | 64 | 378 | 593 | 750,958 |
| The Secret of Dreams.txt | `flat` | 1 | 9 | 19 | 582 | 37,492 |
| The Silver Domino; Or, Side Whispers, Social and Literary.txt | `flat` | 1 | 33 | 152 | 628 | 318,184 |
| The Witches' Dream Book; and Fortune Teller.txt | `flat` | 1 | 32 | 151 | 661 | 334,584 |

