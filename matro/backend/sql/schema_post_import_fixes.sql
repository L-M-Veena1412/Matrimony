-- Apply this AFTER importing the original schema.
-- It corrects relationship issues and naming inconsistencies.

USE matrimony_db;

-- 1) Fix wrong relationship direction for communities <-> profiles
-- Original had: communities.community_id -> profiles.community (wrong direction)
-- Correct is: profiles.community -> communities.community_id

-- Drop the wrong FK if it exists (name may vary by MySQL auto naming)
SET @fk_name := (
  SELECT CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'communities'
    AND COLUMN_NAME = 'community_id'
    AND REFERENCED_TABLE_NAME = 'profiles'
  LIMIT 1
);
SET @sql := IF(@fk_name IS NULL, 'SELECT 1', CONCAT('ALTER TABLE communities DROP FOREIGN KEY ', @fk_name));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Ensure proper FK from profiles.community -> communities.community_id
SET @fk_name := (
  SELECT CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'profiles'
    AND COLUMN_NAME = 'community'
    AND REFERENCED_TABLE_NAME = 'communities'
  LIMIT 1
);
SET @sql := IF(@fk_name IS NULL,
  'ALTER TABLE profiles ADD CONSTRAINT fk_profiles_community FOREIGN KEY (community) REFERENCES communities (community_id)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2) Remove invalid FK profiles.created_at -> profiles.dob (timestamp -> date, invalid logic)
SET @fk_name := (
  SELECT CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'profiles'
    AND COLUMN_NAME = 'created_at'
    AND REFERENCED_TABLE_NAME = 'profiles'
    AND REFERENCED_COLUMN_NAME = 'dob'
  LIMIT 1
);
SET @sql := IF(@fk_name IS NULL, 'SELECT 1', CONCAT('ALTER TABLE profiles DROP FOREIGN KEY ', @fk_name));
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3) Optional: improve uniqueness for geography so names can repeat across regions
-- Uncomment if needed; execute only when your data model needs duplicates across parent regions.
-- ALTER TABLE states DROP INDEX state_name;
-- ALTER TABLE states ADD CONSTRAINT uq_states_country_state UNIQUE (country_id, state_name);
-- ALTER TABLE cities DROP INDEX city_name;
-- ALTER TABLE cities ADD CONSTRAINT uq_cities_state_city UNIQUE (state_id, city_name);

-- 4) Optional: naming typo fix (toungue -> tongue) if you want clean naming now.
-- NOTE: run only if application code is updated to new table/column names.
-- RENAME TABLE partner_pref_mother_toungue TO partner_pref_mother_tongue;
-- ALTER TABLE partner_pref_mother_tongue CHANGE mother_toungue mother_tongue VARCHAR(50);

-- 5) Helpful performance indexes
SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'messages' AND index_name = 'idx_messages_thread_sent'
);
SET @sql := IF(@idx_exists = 0, 'CREATE INDEX idx_messages_thread_sent ON messages (thread_id, sent_at)', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'profile_views' AND index_name = 'idx_profile_views_viewed_at'
);
SET @sql := IF(@idx_exists = 0, 'CREATE INDEX idx_profile_views_viewed_at ON profile_views (viewed_profile_id, viewed_at)', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'interests' AND index_name = 'idx_interests_status_created'
);
SET @sql := IF(@idx_exists = 0, 'CREATE INDEX idx_interests_status_created ON interests (status, created_at)', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'profiles' AND index_name = 'idx_profiles_gender_dob'
);
SET @sql := IF(@idx_exists = 0, 'CREATE INDEX idx_profiles_gender_dob ON profiles (gender, dob)', 'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
