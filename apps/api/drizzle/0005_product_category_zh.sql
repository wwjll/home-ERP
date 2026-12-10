ALTER TABLE `products` ADD `category_zh` text DEFAULT '' NOT NULL;
--> statement-breakpoint
WITH labels(en, zh) AS (VALUES
  ('Mask', '面罩'),
  ('Nebulizer', '雾化器'),
  ('Accessory', '配件'),
  ('Battery', '电池'),
  ('Humidifier', '湿化器')
)
UPDATE products SET category = labels.en, category_zh = labels.zh
FROM labels WHERE lower(trim(category)) = lower(labels.en) OR trim(category) = labels.zh;
--> statement-breakpoint
UPDATE products SET category_zh = category, category = '' WHERE category_zh = '' AND category GLOB '*[一-鿿]*';
