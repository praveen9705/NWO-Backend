INSERT INTO website_content (section_key, content)
VALUES
(
  'home',
  json_object(
    'heading', 'NEW WORLD ORDER',
    'subheading', 'HISTORY HAS BEEN WRITTEN',
    'paragraph', 'First Alliance Ever to Win ABR in Their Debut Battle Royale'
  )
),
(
  'achievements',
  json_object(
    'heading', 'Achievements',
    'firstCard', '8x YC',
    'middleCard', '9 | 12 | 14 | 16',
    'thirdCard', 'YC-37 | EYC-4',
    'tagline', 'More Than an Alliance.',
    'highlightedText', 'A Family of Champions'
  )
),
(
  'alliances',
  json_object(
    'heading', 'Alliances'
  )
),
(
  'about',
  json_object(
    'heading', 'About Us',
    'subheading', 'Management & Founder',
    'description', 'New World Order is more than a collection of alliances. It is a community built around teamwork, shared goals and the belief that every member can contribute to something bigger.',
    'names', json_array(
      'Dematrix',
      'SK',
      'Royal Rajasthan',
      'Sairaj',
      'Callisto',
      'GJ',
      'Mighty Demons'
    )
  )
)
ON CONFLICT(section_key) DO NOTHING;
