# SOTW chapter editorial navigation — durable resume checkpoint

Date: 2026-12-06. Active work: retrospective review of already evaluated chapter introductions and original chapter arguments; prefaces and book introductions are complete for this workstream and are out of scope. Do not resume new chapter processing until the retrospective review is cleared.

## Owner rule (current)
Meaningful navigation first. Under 1,000 UTF-16 characters generally continuous unless logical navigation helps; 1,000–1,400 evaluate; over 1,400 requires subdivision. Where subdivision is necessary, aim for roughly 800 characters or fewer per section; use shorter sections where logical. Do not split sentences mechanically or create generic numbered headings. Preserve the full exact source text, author sequence, notes, quotations, source IDs and source scope. Editorial headings are navigation metadata, not original author text. Existing source scope/attribution issues remain pending separately.

## Current checkpoint
Parent baseline: 6859025c9e675f4339f7cce973ab0301d20d3f58. This checkpoint changes only the two existing navigation metadata files and this resume record. Original chapter snapshots, prefaces, book intros, reader code, other datasets and workflows unchanged. Recovery: prior metadata is in the parent commit; restore only affected paths while preserving concurrent changes.

Completed this checkpoint: Calvin Psalms 3, 4, 5, 10, 16, 22, 32, 35, 36. 41 logical sections; all contiguous UTF-16 slices concatenate exactly to original content_plain, all at most 800 characters. Source IDs, indexed fragment hash fields and spans matched; cryptographic source-byte recomputation and browser/deployment testing not performed. Existing reading IDs preserved at unchanged start offsets; new IDs assigned only for new starts. Psalm 9 already meets the target (prior checkpoint).

## Inventory remaining at this checkpoint
{
  "unreviewed": 1634,
  "continuous": 170,
  "curated": 44,
  "continuousOver1400": 33,
  "continuous1000to1400": 26,
  "curatedOver800": 34,
  "curatedSectionsOver800": 98
}

Next: revisit Calvin Psalm 6, 7 and 18 existing long subdivisions and remaining overlong continuous chapters (begin Psalm 37, 38, 39); proceed through all flagged chapters, including Henry and Keil & Delitzsch. Individually assess the 1,000–1,400 group; retain continuous where no useful subdivisions are warranted. Preserve and update this checkpoint and the existing editorial_batches in both JSON files atomically at each batch. Before advancing reread current main; do not restart already completed material or assume prior lengths imply source scope approval. After retrospective clearance resume Matthew Henry Job 33 onward, then remaining chapter inventory. No blanket source review or SEO publishing claim.
