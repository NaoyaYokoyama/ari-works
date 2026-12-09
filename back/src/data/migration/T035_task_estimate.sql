-- ============================================
-- Migration : T035
-- Description : 三点見積もり（FN0602-BR16）。WBS のタスクの楽観・最頻・悲観の日数。入れていなければ NULL
-- ============================================

ALTER TABLE task ADD COLUMN estimate_optimistic REAL;

ALTER TABLE task ADD COLUMN estimate_likely REAL;

ALTER TABLE task ADD COLUMN estimate_pessimistic REAL;
