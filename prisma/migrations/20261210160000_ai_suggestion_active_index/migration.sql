CREATE UNIQUE INDEX "AISuggestion_active_section_key"
ON "AISuggestion" ("sectionId")
WHERE "status" IN ('PREVIEWED', 'GENERATING', 'PENDING');