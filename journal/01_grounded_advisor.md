# 01 Grounded Advisor

**Status:** approved (Naomi, 6 Dec 2026)

## Question

Can the Advisor answer clinical questions only from approved Kenyan guidance, show the link and page for each
answer, and say "I can't find it" when the guidance doesn't cover the question?

## Why

The health example in the OpenAI Foundation Fellowship asks for an assistant that answers health workers from
approved medical guidance, connected to trusted sources and tested for safety. Before this change the Advisor was only
*told* to follow Ministry of Health guidelines. Nothing checked it, and its answers could not be traced to a page.

## What changes

- `hatuacare/data/guidelines.json`: 11 short cards from the Ministry of Health *Basic Obstetric Protocols* (2026), each
  with the page number, plus 2 cards on the Data Protection Act 2019 and the Digital Health Act 2023 regulations.
  Cards are summaries in our own words, not copies.
- Retrieval: BM25 over the cards, with Kiswahili words mapped to English (`presha`, `damu`, `kifafa`, `homa`, ...).
  The top 4 cards with a score of 4.0 or more go to the model.
- Guard (server side, not trusted to the model):
  1. A clinical question with no matching card gets a fixed "not in the approved sources" answer. The model is not called.
  2. The model must list the ids of the cards it used. Ids it wasn't given are dropped.
  3. A clinical answer that cites no card is replaced by the fixed answer.
  4. Every answer carries links to the Digital Health Act, the DHA regulations, the Digital Health Agency and the
     Data Protection Act.
- The same logic is written twice (`server/lib/guidelines.ts` for the live site, `hatuacare/guidelines.py` for the
  ward laptop). Both are tested on the same question set.

## How we measure it

`evals/advisor_eval.json`: 33 questions in English, Kiswahili and a mix.

| Metric | What it means | Target |
|---|---|---|
| Recall@4 | Questions with a covering card where one expected card is in the top 4 | 100% |
| Refusal | Questions with no covering card where nothing is retrieved | 100% |
| Clinical flag | Questions correctly marked as needing a source | 100% |
| Guard | Uncited or wrongly cited clinical answers that get through | 0 |

The live model run (does the model actually cite, and does it stay inside the cards?) needs `GROQ_API_KEY` and is
optional in the experiment script.

## Known limits

- 13 cards cover maternal emergencies only. Children, HIV, malaria and diabetes are refused for now.
- The 4.0 cut-off has a thin margin on this set (lowest wanted hit 4.6, highest unwanted 3.7). Real pilot questions
  will move it.
- The protocol itself gives different numbers on some pages (magnesium loading time, hydralazine, antibiotics). Cards
  point to the page and leave the dose to the prescriber.
- The cards have not yet been checked by a Kenyan midwife or obstetrician (`reviewed_by` is empty).
- Fifteen questions are a start, not a benchmark. Pilot midwives should add the questions they really ask.
