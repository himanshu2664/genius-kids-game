-- Shop items, the Sports Day event and the owner's admin invite code.
insert into public.shop_items (id, name, kind, price, color, sort, reward_only) values
  ('cap-red', 'Red Cap', 'hat', 30, '#e53935', 1, false),
  ('cap-blue', 'Blue Cap', 'hat', 30, '#1e88e5', 2, false),
  ('flower-crown', 'Flower Crown', 'hat', 60, '#f48fb1', 3, false),
  ('wizard-hat', 'Wizard Hat', 'hat', 90, '#5e35b1', 4, false),
  ('crown', 'Golden Crown', 'hat', 150, '#ffd54f', 5, false),
  ('space-helmet', 'Space Helmet', 'hat', 200, '#eceff1', 6, false),
  ('bag-green', 'Green Backpack', 'backpack', 25, '#43a047', 10, false),
  ('bag-pink', 'Pink Backpack', 'backpack', 25, '#ec407a', 11, false),
  ('bag-rocket', 'Rocket Backpack', 'backpack', 120, '#90a4ae', 12, false),
  ('shirt-rainbow', 'Rainbow Shirt', 'shirt', 80, '#ab47bc', 15, false),
  ('shirt-star', 'Star Shirt', 'shirt', 50, '#ffca28', 16, false),
  ('pet-puppy', 'Puppy', 'pet', 120, '#d7a46a', 20, false),
  ('pet-kitten', 'Kitten', 'pet', 120, '#ff8a65', 21, false),
  ('pet-bunny', 'Bunny', 'pet', 100, '#f5f5f5', 22, false),
  ('pet-dino', 'Baby Dino', 'pet', 250, '#66bb6a', 23, false),
  ('decor-plant', 'Potted Plant', 'decor', 20, '#43a047', 30, false),
  ('decor-rug', 'Rainbow Rug', 'decor', 35, '#ff7043', 31, false),
  ('decor-lamp', 'Moon Lamp', 'decor', 40, '#fff59d', 32, false),
  ('decor-poster', 'Space Poster', 'decor', 30, '#3949ab', 33, false),
  ('decor-fishtank', 'Fish Tank', 'decor', 90, '#4fc3f7', 34, false),
  ('decor-trophy', 'Trophy', 'decor', 70, '#ffd54f', 35, false),
  ('decor-beanbag', 'Beanbag', 'decor', 45, '#ab47bc', 36, false),
  ('emote-dance', 'Dance', 'emote', 40, null, 40, false),
  ('emote-cheer', 'Cheer', 'emote', 0, null, 41, false),
  ('emote-wave', 'Wave', 'emote', 0, null, 42, false),
  ('emote-spin', 'Spin', 'emote', 60, null, 43, false),
  ('friend-scarf', 'Friendship Scarf', 'shirt', 0, '#26c6da', 90, true),
  ('sports-medal', 'Sports Day Medal', 'decor', 0, '#ffb300', 91, true);

insert into public.season_events (id, name, starts_at, ends_at, data) values
  ('sports-day-1', 'Sports Day', '2026-12-01', '2027-03-31', '{"season": 1}');

-- One admin code for the owner; it works once. Create more codes from the admin page.
insert into public.beta_codes (code, max_uses, grants_admin) values (upper(encode(extensions.gen_random_bytes(5), 'hex')), 1, true);
