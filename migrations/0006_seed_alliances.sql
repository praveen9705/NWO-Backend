INSERT INTO alliances
(name, logo_path, display_order)
VALUES
('NWO ELITE GAMERZ', 'alliances/1.webp', 1),
('NWO WARLORDS', 'alliances/2.webp', 2),
('NWO SENTINELS', 'alliances/3.webp', 3),
('NWO APEX', 'alliances/4.webp', 4),
('NWO PREDATORS', 'alliances/5.webp', 5),
('NWO QUANTUM', 'alliances/6.webp', 6),
('NWO STRIKERS', 'alliances/7.webp', 7),
('NWO RISING STARS', 'alliances/8.webp', 8),
('NWO DOMINATORS', 'alliances/9.webp', 9),
('NWO SARPANCH SAAB', 'alliances/10.webp', 10),
('NWO WARRIORS', 'alliances/11.webp', 11)
ON CONFLICT(name) DO NOTHING;
