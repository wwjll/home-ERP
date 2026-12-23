-- OUT-08: the order title is shared. Keep batch order, IDs and every box snapshot.
UPDATE records
SET details = json_set(details, '$.batches', json((
  SELECT json_group_array(json_remove(batch.value, '$.name'))
  FROM (SELECT value FROM json_each(records.details, '$.batches') ORDER BY key) AS batch
)))
WHERE kind = 'outboundOrder'
  AND json_type(details, '$.batches') = 'array'
  AND EXISTS (
    SELECT 1 FROM json_each(records.details, '$.batches')
    WHERE json_type(value, '$.name') IS NOT NULL
  );
