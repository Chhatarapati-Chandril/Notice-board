-- Repeatable baseline categories only, with no real or hard-coded user credentials.
INSERT INTO notice_categories (name) VALUES
('Examination Cell'),
('Training and Placement Cell'),
('Academics'),
('Student Council'),
('NSS'),
('Impact Club'),
('Photography Club'),
('Technical Society'),
('Sports Club'),
('General')
ON CONFLICT (LOWER(name)) DO NOTHING;
