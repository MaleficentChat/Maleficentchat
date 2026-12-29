
const { Pool } = require("pg");

function databaseConnectionConfig() {
  const raw = process.env.DATABASE_URL;
  try {
    const url = new URL(raw);
    const hostname = url.hostname.toLowerCase();
    // Render's internal Postgres host is reachable only on its private network.
    // Internal Render connections do not require TLS; public hosts must verify certificates.
    const privateHost = hostname === "localhost" || hostname === "127.0.0.1" ||
      hostname === "::1" || !hostname.includes(".") ||
      hostname.endsWith(".internal") || hostname.endsWith(".local");
    // Strip URL SSL parameters so node-postgres cannot silently replace this explicit policy.
    for (const key of ["sslmode", "sslrootcert", "sslcert", "sslkey"]) url.searchParams.delete(key);
    const ssl = privateHost ? false : {
      rejectUnauthorized: true,
      ...(process.env.DATABASE_SSL_CA
        ? { ca: process.env.DATABASE_SSL_CA.replace(/\\n/g, "\n") }
        : {})
    };
    return { connectionString: url.toString(), ssl };
  } catch {
    // Invalid/missing URLs are reported by initDB; keep verification enabled for non-private hosts.
    return {
      connectionString: raw,
      ssl: { rejectUnauthorized: true, ...(process.env.DATABASE_SSL_CA ? { ca: process.env.DATABASE_SSL_CA } : {}) }
    };
  }
}

const pool = new Pool({
  ...databaseConnectionConfig(),
  // Keep a small, predictable connection pool on the single-instance free service.
  max: 10,
  // Recycle idle sockets before a Render Postgres/network idle timeout can leave
  // a stale connection in the pool. Also rotate every client periodically so
  // long-lived instances do not keep a connection across infrastructure resets.
  idleTimeoutMillis: 10000,
  maxLifetimeSeconds: 300,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000
});
// node-postgres emits Pool "error" for a network failure on an idle client.
// Without a listener Node treats it as an unhandled EventEmitter error and can
// terminate the whole chat process. The pool discards the failed idle client;
// log only the code/message and allow later requests to acquire a fresh client.
pool.on("error", error => {
  console.warn("[POSTGRES_POOL] Idle client connection failed; client discarded:", {
    code: error?.code || "UNKNOWN",
    message: error?.message || "Unknown PostgreSQL connection error"
  });
});
// A pooled Client is reused across many transactions. Attach its checked-out
// connection error handler once when the Client is first created, not every
// time persistState checks it out; otherwise each save adds another listener
// and eventually triggers MaxListenersExceededWarning.
pool.on("connect", client => {
  client.on("error", error => {
    console.warn("[POSTGRES_CLIENT] PostgreSQL connection failed; client discarded:", {
      code: error?.code || "UNKNOWN",
      message: error?.message || "Unknown PostgreSQL connection error"
    });
  });
});


async function initDB() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users(
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT,
      rank TEXT DEFAULT 'member',
      gold BIGINT DEFAULT 0,
      diamonds BIGINT NOT NULL DEFAULT 0,
      xp INT DEFAULT 0,
      avatar TEXT,
      birth_date DATE,
      gender TEXT,
      bio TEXT,
      email TEXT,
      profile_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      auth_token_version INTEGER NOT NULL DEFAULT 0,
      vip_expires_at TIMESTAMP,
      is_premium BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    );
    ALTER TABLE users ALTER COLUMN gold TYPE BIGINT USING gold::BIGINT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS xp INT DEFAULT 0;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS diamonds BIGINT NOT NULL DEFAULT 0;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS device_fingerprint VARCHAR(255);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_data JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_token_version INTEGER NOT NULL DEFAULT 0;

    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value JSONB);
    DROP TABLE IF EXISTS feature_grants;
    CREATE TABLE IF NOT EXISTS stored_media(
      media_key TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
      original_name TEXT NOT NULL DEFAULT '',
      byte_size BIGINT NOT NULL DEFAULT 0,
      content BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS stored_media_created_idx ON stored_media(created_at);
    CREATE TABLE IF NOT EXISTS device_fingerprints(id SERIAL PRIMARY KEY,fingerprint_hash VARCHAR(255) UNIQUE,ip_hash VARCHAR(255),user_id INT REFERENCES users(id) ON DELETE CASCADE,created_at TIMESTAMP DEFAULT NOW());
    CREATE TABLE IF NOT EXISTS user_ip_history(id BIGSERIAL PRIMARY KEY,user_id INT REFERENCES users(id) ON DELETE CASCADE,ip_address INET NOT NULL,event_type TEXT NOT NULL DEFAULT 'login',user_agent TEXT,recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
    CREATE INDEX IF NOT EXISTS user_ip_history_user_time_idx ON user_ip_history(user_id,recorded_at DESC);
    CREATE INDEX IF NOT EXISTS user_ip_history_ip_idx ON user_ip_history(ip_address);
    ALTER TABLE device_fingerprints ADD COLUMN IF NOT EXISTS ip_hash VARCHAR(255);
    CREATE TABLE IF NOT EXISTS private_nicknames(id SERIAL PRIMARY KEY,owner_id INT REFERENCES users(id) ON DELETE CASCADE,target_user_id INT REFERENCES users(id) ON DELETE CASCADE,nickname VARCHAR(50) NOT NULL,UNIQUE(owner_id,target_user_id));
    CREATE TABLE IF NOT EXISTS admin_logs(id SERIAL PRIMARY KEY,action_type VARCHAR(100),performed_by INT REFERENCES users(id) ON DELETE SET NULL,target_user_id INT REFERENCES users(id) ON DELETE SET NULL,details TEXT,created_at TIMESTAMP DEFAULT NOW());
CREATE INDEX IF NOT EXISTS admin_logs_created_idx ON admin_logs(created_at DESC,id DESC);
    CREATE INDEX IF NOT EXISTS admin_logs_actor_created_idx ON admin_logs(performed_by,created_at DESC);
    CREATE TABLE IF NOT EXISTS profile_notes(id SERIAL PRIMARY KEY,user_id INT REFERENCES users(id) ON DELETE CASCADE,added_by INT REFERENCES users(id) ON DELETE SET NULL,note TEXT,created_at TIMESTAMP DEFAULT NOW());
    CREATE TABLE IF NOT EXISTS profile_guestbook(id BIGSERIAL PRIMARY KEY,target_user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,author_id INT REFERENCES users(id) ON DELETE SET NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','HIDDEN')),created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
    CREATE INDEX IF NOT EXISTS profile_guestbook_target_status_time_idx ON profile_guestbook(target_user_id,status,created_at DESC);
    CREATE INDEX IF NOT EXISTS profile_guestbook_author_time_idx ON profile_guestbook(author_id,created_at DESC);

    CREATE TABLE IF NOT EXISTS rooms(
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      created_by INT REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      icon TEXT DEFAULT '💬',
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'Community',
      is_public BOOLEAN DEFAULT true,
      password_hash TEXT,
      rank_required TEXT DEFAULT 'MEMBER',
      slow_mode INT DEFAULT 0,
      announcement TEXT DEFAULT '',
      banner TEXT DEFAULT '',
      invite_token TEXT
    );
    -- Upgrade older room tables too: CREATE TABLE IF NOT EXISTS does not add columns.
    -- Keep every column used by room creation/editing available on older databases.
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS icon TEXT DEFAULT '💬';
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Community';
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT true;
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS password_hash TEXT;
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS rank_required TEXT DEFAULT 'MEMBER';
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS slow_mode INT DEFAULT 0;
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS announcement TEXT DEFAULT '';
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS banner TEXT DEFAULT '';
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS invite_token TEXT;
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS min_age INT DEFAULT 0;
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS max_age INT DEFAULT 120;
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS is_default BOOLEAN DEFAULT false;
    ALTER TABLE rooms ADD COLUMN IF NOT EXISTS room_code TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS rooms_room_code_unique_idx ON rooms(room_code) WHERE room_code IS NOT NULL;
    UPDATE rooms SET room_code=LPAD(FLOOR(RANDOM()*10000000000)::BIGINT::TEXT,10,'0') WHERE is_public=false AND room_code IS NULL;
    -- Age gates are no longer supported: normalize existing rooms to unrestricted.
    UPDATE rooms SET min_age=0,max_age=120;

    CREATE TABLE IF NOT EXISTS room_announcements(
      id TEXT PRIMARY KEY,
      room_id INT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      user_id INT REFERENCES users(id) ON DELETE SET NULL,
      text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS room_announcements_room_time_idx ON room_announcements(room_id,created_at DESC);

    CREATE TABLE IF NOT EXISTS room_messages(
      id TEXT PRIMARY KEY,
      room_id INT REFERENCES rooms(id) ON DELETE CASCADE,
      user_id INT REFERENCES users(id) ON DELETE SET NULL,
      data JSONB NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE room_messages ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    CREATE INDEX IF NOT EXISTS room_messages_room_created_idx ON room_messages(room_id, created_at);
    CREATE INDEX IF NOT EXISTS room_messages_room_created_id_desc_idx ON room_messages(room_id,created_at DESC,id DESC);
    CREATE INDEX IF NOT EXISTS room_messages_room_updated_idx ON room_messages(room_id,updated_at,id);
    -- Media lookups must not scan the full room history for deleted attachments.
    CREATE INDEX IF NOT EXISTS room_messages_deleted_attachment_url_idx
      ON room_messages ((data->'deletedSnapshot'->'attachment'->>'url'))
      WHERE data->'deleted'='true'::jsonb;
    CREATE OR REPLACE FUNCTION mc_touch_room_message_updated_at() RETURNS trigger
      LANGUAGE plpgsql
      AS 'BEGIN NEW.updated_at = NOW(); RETURN NEW; END';
    DROP TRIGGER IF EXISTS room_messages_touch_updated_at ON room_messages;
    CREATE TRIGGER room_messages_touch_updated_at
      BEFORE UPDATE ON room_messages
      FOR EACH ROW EXECUTE FUNCTION mc_touch_room_message_updated_at();

    -- Immutable-by-default evidence snapshots created before a room is cleared.
    -- No cascading foreign keys: evidence remains available if a room/account is later removed.
    CREATE TABLE IF NOT EXISTS room_clear_evidence(
      id BIGSERIAL PRIMARY KEY,
      room_id INT,
      room_name TEXT NOT NULL,
      cleared_by INT,
      cleared_by_username TEXT NOT NULL DEFAULT 'Unknown',
      cleared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      message_count INT NOT NULL DEFAULT 0,
      messages JSONB NOT NULL DEFAULT '[]'::jsonb
    );
    CREATE INDEX IF NOT EXISTS room_clear_evidence_room_time_idx ON room_clear_evidence(room_id, cleared_at DESC);
    CREATE INDEX IF NOT EXISTS room_clear_evidence_time_idx ON room_clear_evidence(cleared_at DESC);

    CREATE TABLE IF NOT EXISTS private_messages(
      id TEXT PRIMARY KEY,
      sender_id INT REFERENCES users(id) ON DELETE SET NULL,
      receiver_id INT REFERENCES users(id) ON DELETE SET NULL,
      message TEXT,
      data JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS private_messages_pair_idx ON private_messages(sender_id,receiver_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS dm_live_locations(
      id TEXT PRIMARY KEY,
      sender_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      receiver_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      latitude DOUBLE PRECISION NOT NULL,
      longitude DOUBLE PRECISION NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      stopped_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS dm_live_locations_pair_idx ON dm_live_locations(sender_id,receiver_id,expires_at DESC) WHERE stopped_at IS NULL;
    CREATE INDEX IF NOT EXISTS private_messages_reverse_pair_idx ON private_messages(receiver_id,sender_id,created_at DESC);
    -- Fast indexed lookups for private-message attachment authorization and tombstones.
    CREATE INDEX IF NOT EXISTS private_messages_deleted_attachment_url_idx
      ON private_messages ((data->'deletedSnapshot'->'attachment'->>'url'))
      WHERE data->'deleted'='true'::jsonb;
    CREATE INDEX IF NOT EXISTS private_messages_attachment_url_idx
      ON private_messages ((data->'attachment'->>'url'))
      WHERE data->'attachment'->>'url' IS NOT NULL;
CREATE INDEX IF NOT EXISTS private_messages_receiver_unread_idx ON private_messages(receiver_id,created_at DESC) WHERE data->>'read' IS DISTINCT FROM 'true';

    CREATE TABLE IF NOT EXISTS native_device_tokens(
      id BIGSERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      fcm_token TEXT NOT NULL UNIQUE,
      credential_hash TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_used_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS native_device_tokens_user_idx ON native_device_tokens(user_id);

    CREATE TABLE IF NOT EXISTS reports(
      id TEXT PRIMARY KEY,
      reporter_id INT REFERENCES users(id) ON DELETE SET NULL,
      reported_id INT REFERENCES users(id) ON DELETE SET NULL,
      conversation_user_id INT REFERENCES users(id) ON DELETE SET NULL,
      message_id TEXT,
      room_id INT,
      reason TEXT,
      data JSONB,
      created_at TIMESTAMP DEFAULT NOW()
    );
CREATE INDEX IF NOT EXISTS reports_created_idx ON reports(created_at DESC);
    CREATE INDEX IF NOT EXISTS reports_reported_created_idx ON reports(reported_id,created_at DESC);

    CREATE TABLE IF NOT EXISTS gifts(
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      image TEXT,
      price INT DEFAULT 0,
      is_predefined BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    );
    ALTER TABLE gifts ADD COLUMN IF NOT EXISTS is_predefined BOOLEAN DEFAULT false;
    ALTER TABLE gifts ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();
    CREATE TABLE IF NOT EXISTS user_gifts(
      id SERIAL PRIMARY KEY,
      sender_user_id INT REFERENCES users(id) ON DELETE SET NULL,
      receiver_user_id INT REFERENCES users(id) ON DELETE CASCADE,
      sender_username TEXT NOT NULL,
      sender_display_name TEXT NOT NULL DEFAULT '',
      gift_id INT REFERENCES gifts(id) ON DELETE SET NULL,
      gift_name TEXT NOT NULL,
      gift_icon TEXT NOT NULL DEFAULT '🎁',
      gold_cost INT NOT NULL DEFAULT 0,
      message TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS user_gifts_receiver_created_idx ON user_gifts(receiver_user_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS mc_moments(
      id BIGSERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      moment_type TEXT NOT NULL CHECK(moment_type IN ('photo','video','text')),
      media_url TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      audience TEXT NOT NULL DEFAULT 'friends' CHECK(audience IN ('everyone','friends','selected')),
      selected_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      overlay_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL
    );
    ALTER TABLE mc_moments ADD COLUMN IF NOT EXISTS text_content TEXT NOT NULL DEFAULT ''; 
    CREATE INDEX IF NOT EXISTS mc_moments_expiry_idx ON mc_moments(expires_at);
    CREATE INDEX IF NOT EXISTS mc_moments_user_created_idx ON mc_moments(user_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS mc_moment_views(
      moment_id BIGINT NOT NULL REFERENCES mc_moments(id) ON DELETE CASCADE,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(moment_id,user_id)
    );
    CREATE INDEX IF NOT EXISTS mc_moment_views_user_idx ON mc_moment_views(user_id,viewed_at DESC);
    CREATE TABLE IF NOT EXISTS mc_moment_likes(
      moment_id BIGINT NOT NULL REFERENCES mc_moments(id) ON DELETE CASCADE,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(moment_id,user_id)
    );
    CREATE INDEX IF NOT EXISTS mc_moment_likes_user_idx ON mc_moment_likes(user_id,created_at DESC);

    CREATE TABLE IF NOT EXISTS mc_posts(
      id BIGSERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      media_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
      caption TEXT NOT NULL DEFAULT '',
      hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
      audience TEXT NOT NULL DEFAULT 'friends' CHECK(audience IN ('everyone','friends','selected')),
      selected_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS mc_posts_created_idx ON mc_posts(created_at DESC);
    CREATE INDEX IF NOT EXISTS mc_posts_user_created_idx ON mc_posts(user_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS mc_post_likes(
      post_id BIGINT NOT NULL REFERENCES mc_posts(id) ON DELETE CASCADE,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(post_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS mc_post_comments(
      id BIGSERIAL PRIMARY KEY,
      post_id BIGINT NOT NULL REFERENCES mc_posts(id) ON DELETE CASCADE,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS mc_post_comments_post_idx ON mc_post_comments(post_id,created_at);
    CREATE TABLE IF NOT EXISTS mc_reels(
      id BIGSERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      media_url TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'video/mp4',
      caption TEXT NOT NULL DEFAULT '',
      hashtags JSONB NOT NULL DEFAULT '[]'::jsonb,
      audience TEXT NOT NULL DEFAULT 'friends' CHECK(audience IN ('everyone','friends','selected')),
      selected_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      allow_duet BOOLEAN NOT NULL DEFAULT true,
      allow_stitch BOOLEAN NOT NULL DEFAULT true,
      remix_of BIGINT REFERENCES mc_reels(id) ON DELETE CASCADE,
      remix_type TEXT NOT NULL DEFAULT '',
      music_title TEXT NOT NULL DEFAULT '',
      playback_speed NUMERIC NOT NULL DEFAULT 1,
      filter_name TEXT NOT NULL DEFAULT 'none',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE mc_reels ADD COLUMN IF NOT EXISTS tagged_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE mc_reels ADD COLUMN IF NOT EXISTS cover_url TEXT NOT NULL DEFAULT '';
    CREATE INDEX IF NOT EXISTS mc_reels_created_idx ON mc_reels(created_at DESC);
    CREATE INDEX IF NOT EXISTS mc_reels_user_created_idx ON mc_reels(user_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS mc_reel_likes(
      reel_id BIGINT NOT NULL REFERENCES mc_reels(id) ON DELETE CASCADE,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(reel_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS mc_reel_saves(
      reel_id BIGINT NOT NULL REFERENCES mc_reels(id) ON DELETE CASCADE,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(reel_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS mc_reel_views(
      reel_id BIGINT NOT NULL REFERENCES mc_reels(id) ON DELETE CASCADE,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      view_date DATE NOT NULL DEFAULT CURRENT_DATE,
      watched_seconds NUMERIC(8,2) NOT NULL DEFAULT 0,
      completed BOOLEAN NOT NULL DEFAULT false,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(reel_id,user_id,view_date)
    );
    CREATE INDEX IF NOT EXISTS mc_reel_views_user_idx ON mc_reel_views(user_id,view_date DESC);
    CREATE TABLE IF NOT EXISTS mc_reel_follows(
      follower_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      creator_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(follower_id,creator_id),
      CHECK(follower_id<>creator_id)
    );
    CREATE INDEX IF NOT EXISTS mc_reel_follows_creator_idx ON mc_reel_follows(creator_id,follower_id);
    CREATE TABLE IF NOT EXISTS mc_reel_comments(
      id BIGSERIAL PRIMARY KEY,
      reel_id BIGINT NOT NULL REFERENCES mc_reels(id) ON DELETE CASCADE,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE mc_reels ADD COLUMN IF NOT EXISTS allow_comments BOOLEAN NOT NULL DEFAULT true;
    ALTER TABLE mc_reel_comments ADD COLUMN IF NOT EXISTS parent_id BIGINT REFERENCES mc_reel_comments(id) ON DELETE CASCADE;
    ALTER TABLE mc_reel_comments ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN NOT NULL DEFAULT false;
    CREATE INDEX IF NOT EXISTS mc_reel_comments_idx ON mc_reel_comments(reel_id,created_at);
    CREATE INDEX IF NOT EXISTS mc_reel_comments_parent_idx ON mc_reel_comments(parent_id,created_at);
    CREATE TABLE IF NOT EXISTS mc_reel_comment_likes(comment_id BIGINT NOT NULL REFERENCES mc_reel_comments(id) ON DELETE CASCADE,user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),PRIMARY KEY(comment_id,user_id));
    ALTER TABLE mc_reels ADD COLUMN IF NOT EXISTS music_track_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE mc_reels ADD COLUMN IF NOT EXISTS music_artist TEXT NOT NULL DEFAULT '';
    CREATE TABLE IF NOT EXISTS mc_soundstripe_consents(user_id INT PRIMARY KEY,terms_version TEXT NOT NULL,accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
    ALTER TABLE mc_soundstripe_consents DROP CONSTRAINT IF EXISTS mc_soundstripe_consents_user_id_fkey;



    CREATE TABLE IF NOT EXISTS mc_music_tracks(id BIGSERIAL PRIMARY KEY,user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,title VARCHAR(100) NOT NULL,artist VARCHAR(100) NOT NULL,language VARCHAR(12) NOT NULL CHECK(language IN ('hindi','english','other')),genre VARCHAR(50) NOT NULL,mood VARCHAR(40) NOT NULL DEFAULT '',audio_key TEXT NOT NULL,audio_mime VARCHAR(100) NOT NULL,status VARCHAR(12) NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),rights_confirmed_at TIMESTAMPTZ NOT NULL,reviewed_by INT REFERENCES users(id) ON DELETE SET NULL,reviewed_at TIMESTAMPTZ,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
    CREATE INDEX IF NOT EXISTS mc_music_tracks_catalog_idx ON mc_music_tracks(status,created_at DESC,id DESC);
    CREATE INDEX IF NOT EXISTS mc_music_tracks_user_idx ON mc_music_tracks(user_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS doodles(
      id BIGSERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(80) NOT NULL DEFAULT 'Untitled doodle',
      image_data TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS doodles_user_created_idx ON doodles(user_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS history(
      id SERIAL PRIMARY KEY,
      user_id INT,
      action TEXT,
      details JSONB,
      is_cleared BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS filter_words(
      id SERIAL PRIMARY KEY,
      word TEXT UNIQUE,
      added_by INT,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS notifications(
      id SERIAL PRIMARY KEY,
      user_id INT REFERENCES users(id) ON DELETE CASCADE,
      type TEXT,
      title TEXT NOT NULL DEFAULT '',
      message TEXT,
      is_read BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT NOW()
    );
CREATE INDEX IF NOT EXISTS notifications_user_created_idx ON notifications(user_id,created_at DESC);
    CREATE INDEX IF NOT EXISTS notifications_user_unread_created_idx ON notifications(user_id,is_read,created_at DESC);
    ALTER TABLE notifications ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '';
    CREATE TABLE IF NOT EXISTS gold_ledger(
      id BIGSERIAL PRIMARY KEY,
      user_id INT REFERENCES users(id) ON DELETE CASCADE,
      actor_user_id INT REFERENCES users(id) ON DELETE SET NULL,
      entry_type TEXT NOT NULL,
      amount BIGINT NOT NULL,
      balance_after BIGINT NOT NULL,
      item_id TEXT,
      description TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    -- Upgrade existing ledger columns too; CREATE TABLE IF NOT EXISTS alone
    -- does not change the types on databases created by older deployments.
    ALTER TABLE gold_ledger ALTER COLUMN amount TYPE BIGINT USING amount::BIGINT;
    ALTER TABLE gold_ledger ALTER COLUMN balance_after TYPE BIGINT USING balance_after::BIGINT;
    CREATE INDEX IF NOT EXISTS gold_ledger_user_created_idx ON gold_ledger(user_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS cosmetic_items(
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK(category IN ('frame','theme','badge')),
      icon TEXT NOT NULL DEFAULT '✨',
      price INT NOT NULL CHECK(price >= 0),
      enabled BOOLEAN NOT NULL DEFAULT true
    );
    CREATE TABLE IF NOT EXISTS user_cosmetics(
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL REFERENCES cosmetic_items(id) ON DELETE CASCADE,
      equipped BOOLEAN NOT NULL DEFAULT false,
      purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(user_id,item_id)
    );
    CREATE INDEX IF NOT EXISTS user_cosmetics_user_idx ON user_cosmetics(user_id,equipped);
    CREATE TABLE IF NOT EXISTS daily_rewards(
      user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      last_claim TIMESTAMP, streak INT DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS wallet_transactions(
      id TEXT PRIMARY KEY,
      sender_id INT REFERENCES users(id) ON DELETE SET NULL,
      recipient_id INT REFERENCES users(id) ON DELETE SET NULL,
      currency TEXT NOT NULL CHECK(currency IN ('DIAMONDS','GOLD')),
      amount BIGINT NOT NULL CHECK(amount > 0),
      type TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS wallet_transactions_sender_idx ON wallet_transactions(sender_id,created_at DESC);
    CREATE INDEX IF NOT EXISTS wallet_transactions_recipient_idx ON wallet_transactions(recipient_id,created_at DESC);
    CREATE TABLE IF NOT EXISTS premium_requests(
      id SERIAL PRIMARY KEY, user_id INT REFERENCES users(id) ON DELETE CASCADE,
      status TEXT DEFAULT 'pending', created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS bots(
      id SERIAL PRIMARY KEY, name TEXT UNIQUE NOT NULL, avatar TEXT, auto_reply TEXT,
      is_active BOOLEAN DEFAULT true, created_at TIMESTAMP DEFAULT NOW()
    );
  `);

  // Never seed a publicly known default password. A new installation must
  // supply OWNER_PASSWORD; existing Developer credentials are preserved.
  if (process.env.OWNER_PASSWORD) {
    const developerHash = await bcryptHash(process.env.OWNER_PASSWORD);
    await pool.query(
      `INSERT INTO users(username,password,rank,gold,xp)
       VALUES('Maleficent',$1,'Developer',999999,999999)
       ON CONFLICT(username) DO NOTHING`,
      [developerHash]
    );
  }

  // Ensure Main Room exists without deleting existing rooms or message history.
  // The legacy room_structure marker is retained for compatibility with older deploys.
  await pool.query(`INSERT INTO rooms(name,created_by,icon,description,category,is_public,rank_required,invite_token,min_age,max_age,is_default)
    VALUES ('Main Room',(SELECT id FROM users WHERE username='Maleficent'),'🏠','The main community chat room.','Community',true,'MEMBER','main-room',0,120,true)
    ON CONFLICT(name) DO NOTHING`);
  await pool.query(`INSERT INTO settings(key,value) VALUES('room_structure_v1','true'::jsonb) ON CONFLICT(key) DO NOTHING`);

  // Quiz Room is the sole default room. Keep the retired Main Room and its
  // history intact, but never make it the default again.
  await pool.query(`UPDATE rooms SET is_default=(name='Quiz Room') WHERE name IN ('Main Room','Quiz Room')`);
  await pool.query(`UPDATE rooms SET is_default=false WHERE name NOT IN ('Main Room','Quiz Room')`);

  const giftValues = `VALUES
    ('Rose','🌹',10),('Chocolate','🍫',15),('Heart','❤️',20),('Teddy Bear','🧸',25),('Diamond','💎',100),('Crown','👑',150),('Cake','🎂',30),('Flower','🌸',15),('Star','⭐',20),('Gift Box','🎁',50),
    ('Crown Jewel','💍',75),('Coffee','☕',10),('Cupcake','🧁',15),('Butterfly','🦋',20),('Moon','🌙',20),('Sun','☀️',20),('Music','🎵',10),('Paw','🐾',10),('Unicorn','🦄',40),('Castle','🏰',60)`;
  await pool.query(`UPDATE gifts g SET image=x.emoji,price=x.price,is_predefined=true FROM (${giftValues}) AS x(name,emoji,price) WHERE g.name=x.name`);
  await pool.query(`INSERT INTO gifts(name,image,price,is_predefined) SELECT x.name,x.emoji,x.price,true FROM (${giftValues}) AS x(name,emoji,price) WHERE NOT EXISTS (SELECT 1 FROM gifts g WHERE g.name=x.name)`);
  await pool.query(`INSERT INTO cosmetic_items(id,name,description,category,icon,price) VALUES
    ('frame_moonlit','Moonlit Frame','A silver lunar frame for your profile.','frame','🌙',250),
    ('frame_obsidian','Obsidian Frame','A dark, polished frame with a gothic feel.','frame','🖤',500),
    ('frame_arcane','Arcane Frame','A violet magical frame.','frame','🔮',900),
    ('theme_twilight','Twilight Theme','A subtle purple accent for your profile.','theme','🌌',350),
    ('theme_crimson','Crimson Theme','A deep crimson profile accent.','theme','🩸',450),
    ('badge_nightowl','Night Owl Badge','For members who love the late-night lounge.','badge','🦉',200),
    ('badge_stargazer','Stargazer Badge','A little cosmic flair for your profile.','badge','✨',300),
    ('badge_royal','Royal Badge','A regal collectible profile badge.','badge','👑',1200)
  ON CONFLICT(id) DO NOTHING`);
}

// bcryptjs is synchronous, but keeping the helper makes the init sequence explicit.
async function bcryptHash(password) {
  const bcrypt = require("bcryptjs");
  return bcrypt.hash(password,10);
}

async function loadState(defaultState) {
  const { rows: settingRows } = await pool.query(`SELECT key,value FROM settings`);
  const settingsByKey = new Map(settingRows.map(row => [row.key, row.value]));
  let state = defaultState;
  const legacy = settingsByKey.get('legacy_state');
  if (legacy && typeof legacy === "object") state = { ...defaultState, ...legacy };

  const legacyUsersById = new Map();
  for (const user of state.users || []) {
    const key = String(user.id);
    if (!legacyUsersById.has(key)) legacyUsersById.set(key, user);
  }

  const { rows: users } = await pool.query(`SELECT * FROM users ORDER BY id`);
  state.users = users.map(row => ({
    ...(legacyUsersById.get(String(row.id)) || {}),
    ...(row.profile_data && typeof row.profile_data === 'object' ? row.profile_data : {}),
    id: String(row.id),
    username: row.username,
    password: row.password,
    passwordHash: row.password && row.password.startsWith("$2") ? row.password : undefined,
    rank: require("./public/rank-system.js").normalize(row.rank),
    gold: Number(row.gold || 0),
    diamonds: Number(row.diamonds || 0),
    xp: Number(row.xp || 0),
    avatar: row.avatar || "",
    birthDate: row.birth_date ? new Date(row.birth_date).toISOString().slice(0,10) : "",
    dateOfBirth: row.birth_date ? new Date(row.birth_date).toISOString().slice(0,10) : "",
    gender: row.gender || "",
    bio: row.bio || "",
    email: row.email || "",
    authTokenVersion: Number(row.auth_token_version || 0),
    vipExpiresAt: row.vip_expires_at ? new Date(row.vip_expires_at).getTime() : null,
    vip_expires_at: row.vip_expires_at ? new Date(row.vip_expires_at).getTime() : null,
    isPremium: !!row.is_premium,
    is_premium: !!row.is_premium,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now()
  }));

  // Load equipped Gold Boutique cosmetics from PostgreSQL so they persist across restarts.
  const { rows: equippedCosmetics } = await pool.query(`SELECT uc.user_id,c.id,c.name,c.category,c.icon,c.description FROM user_cosmetics uc JOIN cosmetic_items c ON c.id=uc.item_id WHERE uc.equipped=true AND c.enabled=true ORDER BY c.category`);
  const cosmeticsByUser = new Map();
  for (const item of equippedCosmetics) {
    const key=String(item.user_id);
    if(!cosmeticsByUser.has(key)) cosmeticsByUser.set(key,[]);
    cosmeticsByUser.get(key).push({id:item.id,name:item.name,category:item.category,icon:item.icon,description:item.description});
  }
  for (const user of state.users) user.equippedCosmetics=cosmeticsByUser.get(String(user.id))||[];

  // The permanent Developer can never be demoted, muted or otherwise changed by stale legacy state.
  const dev = state.users.find(u=>u.username.toLowerCase()==='maleficent');
  if (dev) {
    dev.rank="DEVELOPER";
    dev.passwordHash=dev.password && dev.password.startsWith("$2") ? dev.password : undefined;
  }

  // These startup reads are independent. Keep concurrency bounded so startup
  // does not occupy the entire default PostgreSQL pool at once.
  const [
    { rows: roomRows },
    { rows: roomAnnouncementRows },
    { rows: messageRows },
    { rows: dmRows }
  ] = await Promise.all([
    pool.query(`SELECT * FROM rooms ORDER BY created_at,id`),
    pool.query(`SELECT id,room_id,user_id,text,created_at FROM room_announcements ORDER BY created_at DESC,id DESC`),
    pool.query(`SELECT data FROM room_messages ORDER BY created_at`),
    pool.query(`SELECT data FROM private_messages ORDER BY created_at`)
  ]);
  const [
    { rows: giftRows },
    { rows: reportRows },
    { rows: auditRows },
  ] = await Promise.all([
    pool.query(`SELECT id,sender_user_id,receiver_user_id,sender_username,sender_display_name,gift_name,gift_icon,gold_cost,message,created_at FROM user_gifts ORDER BY created_at`),
    pool.query(`SELECT data FROM reports ORDER BY created_at`),
    pool.query(`
      SELECT l.id,l.action_type,l.performed_by,l.target_user_id,l.details,l.created_at,
             performer.username AS performer_username,target.username AS target_username
      FROM admin_logs l
      LEFT JOIN users performer ON performer.id=l.performed_by
      LEFT JOIN users target ON target.id=l.target_user_id
      ORDER BY l.created_at DESC,l.id DESC
      LIMIT 5000
    `),
  ]);
  const [
    { rows: gifts },
    { rows: filters }
  ] = await Promise.all([
    pool.query(`SELECT * FROM gifts ORDER BY id`),
    pool.query(`SELECT word FROM filter_words ORDER BY id`)
  ]);

  // PostgreSQL is the source of truth for rooms; do not re-import stale legacy room lists.
  const announcementsByRoom=new Map();
  for(const item of roomAnnouncementRows){
    const key=String(item.room_id);
    if(!announcementsByRoom.has(key))announcementsByRoom.set(key,[]);
    announcementsByRoom.get(key).push({id:String(item.id),roomId:key,userId:item.user_id?String(item.user_id):null,text:String(item.text||""),time:item.created_at?new Date(item.created_at).getTime():0});
  }
  state.rooms = roomRows.filter(r=>!r.split_parent_id).map(r=>({
    id:String(r.id), name:r.name, icon:r.icon||"💬", description:r.description||"", category:r.category||"Community", isDefault:!!r.is_default,
    minAge:Number(r.min_age??0), maxAge:Number(r.max_age??120),
    public:r.is_public!==false, passwordHash:r.password_hash||null, rankRequired:String(r.rank_required||"MEMBER").toUpperCase(),
    slowMode:Number(r.slow_mode||0), announcement:r.announcement||"", announcements:announcementsByRoom.get(String(r.id))||[], ownerId:r.created_by?String(r.created_by):null,
    banner:r.banner||"", inviteToken:r.invite_token||""
  }));

  state.messages = messageRows.map(r=>r.data).filter(Boolean);

  state.privateMessages = dmRows.map(r=>r.data).filter(Boolean);

  const usersById = new Map(state.users.map(user => [String(user.id), user]));
  for (const gift of giftRows) {
    const receiver=usersById.get(String(gift.receiver_user_id));
    if (!receiver) continue;
    receiver.giftsReceived ||= [];
    receiver.giftsReceived.push({id:String(gift.id),from:gift.sender_user_id?String(gift.sender_user_id):null,fromUsername:gift.sender_username,fromDisplayName:gift.sender_display_name,gift:gift.gift_name,icon:gift.gift_icon,cost:Number(gift.gold_cost||0),message:gift.message||'',time:gift.created_at?new Date(gift.created_at).getTime():Date.now()});
  }

  state.reports = reportRows.map(r=>r.data).filter(Boolean);

  // PostgreSQL is the source of truth for staff audit history. Restore it into
  // the legacy dashboard shape so history survives restarts and redeploys.
  // Prefer the durable audit table, but preserve legacy saved logs if an older deployment
  // could not write admin_logs. This avoids making the Staff Dashboard look empty on restart.
  if (auditRows.length) {
    state.logs = auditRows.reverse().map(row => {
      let details = {};
      try {
        const parsed = typeof row.details === "string" ? JSON.parse(row.details) : row.details;
        if (parsed && typeof parsed === "object") details = parsed;
        else if (parsed != null) details = { message: String(parsed) };
      } catch {
        if (row.details) details = { message: String(row.details) };
      }
      return {
        id: String(row.id),
        time: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
        actor: row.performer_username || "SYSTEM",
        action: row.action_type || "ACTION",
        target: row.target_username || details.target || (row.target_user_id ? String(row.target_user_id) : ""),
        meta: details.meta && typeof details.meta === "object" ? details.meta : details
      };
    });
  } else {
    state.logs = Array.isArray(state.logs) ? state.logs : [];
  }

  state.settings ||= {};
  state.settings.feature_grants = settingsByKey.get('feature_grants') || state.settings.feature_grants || {};
  delete state.userFeatureGrants;
  delete state.settings.user_feature_blocks;
  state.settings.admin_log_settings = settingsByKey.get('admin_log_settings') || state.settings.admin_log_settings || {};
  for(const [key,val] of settingRows.map(x=>[x.key,x.value])) {
    if(["gold_per_message","xp_per_message","daily_xp_limit","filter_affected_ranks","filter_mute_duration"].includes(key)) state.settings[key]=val;
  }
  state.settings.daily_reward_gold=Number(settingsByKey.get('daily_reward_gold')??state.settings.daily_reward_gold??25);
  state.settings.daily_reward_xp=Number(settingsByKey.get('daily_reward_xp')??state.settings.daily_reward_xp??15);
  state.settings.goldPerMessage=Number(state.settings.gold_per_message??state.settings.goldPerMessage??0);
  state.settings.xpPerMessage=Number(state.settings.xp_per_message??state.settings.xpPerMessage??5);
  state.settings.dailyXpLimit=Number(state.settings.daily_xp_limit??state.settings.dailyXpLimit??500);
  state.settings.filterMuteDurationMinutes=Number(state.settings.filter_mute_duration??state.settings.filterMuteDurationMinutes??5);
  state.settings.filter_affected_ranks=state.settings.filter_affected_ranks||state.settings.filterAffectedRanks||["MEMBER","VIP","PREMIUM","MOD","ADMIN","SUPER_ADMIN","COMMISSOR","COOWNER","OWNER"];

  state.gifts = gifts.map(g => ({id:String(g.id),name:g.name,icon:g.image||"🎁",image:g.image||"",cost:Number(g.price||0),price:Number(g.price||0),creator:"SYSTEM",custom:false}));
  state.bannedWords = filters.map(x=>x.word);

  return state;
}

function cryptoToken(){ return require("crypto").randomBytes(12).toString("hex"); }

async function persistState(state) {
  // Snapshot the state before any database awaits. Chat histories live in their
  // own tables, so routine saves only persist settings, users and filter words.
  const excluded = new Set(["users","gifts","bannedWords","rooms","messages","privateMessages","reports"]);
  const copy = Object.fromEntries(Object.entries(state).filter(([key]) => !excluded.has(key)));
  const legacyArchive=state.settings?.legacy_state;
  // A stale nested legacy_state snapshot is an unused backup, not live settings.
  // Preserve it once in a separate row, then keep it out of every routine save.
  if(copy.settings&&typeof copy.settings==="object"){
    copy.settings={...copy.settings};
    delete copy.settings.legacy_state;
  }
  const userRows = (state.users || []).filter(u=>Number.isFinite(Number(u.id))).map(u=>{
    const profileData={...u};
    for (const key of ["id","username","password","passwordHash","rank","gold","diamonds","xp","avatar","birthDate","dateOfBirth","gender","bio","email","vipExpiresAt","vip_expires_at","isPremium","is_premium","authTokenVersion","giftsReceived"]) delete profileData[key];
    return {
      id:Number(u.id),username:u.username,password:u.passwordHash||u.password||"",
      rank:String(u.rank||"MEMBER"),xp:Number(u.xp||0),
      avatar:u.avatar||null,birth_date:u.birthDate||u.dateOfBirth||null,
      gender:u.gender||null,bio:u.bio||null,email:u.email||null,
      vip_expires_at:(u.vipExpiresAt||u.vip_expires_at)?new Date(u.vipExpiresAt||u.vip_expires_at).toISOString():null,
      is_premium:!!(u.isPremium||u.is_premium),profile_data:profileData
    };
  });
  const filterWords=[...new Set((state.bannedWords||[]).map(w=>String(w).trim().toLowerCase()).filter(Boolean))];
  const addedBy=Number(state.users?.find(u=>u.username?.toLowerCase()==="maleficent")?.id)||null;
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    if(legacyArchive&&typeof legacyArchive==="object"&&!Array.isArray(legacyArchive))await client.query("INSERT INTO settings(key,value) VALUES('legacy_state_archive',$1::jsonb) ON CONFLICT(key) DO NOTHING",[JSON.stringify(legacyArchive)]);
    await client.query("INSERT INTO settings(key,value) VALUES('feature_grants',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify(state.settings?.feature_grants||{})]);
    await client.query("INSERT INTO settings(key,value) VALUES('legacy_state',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[JSON.stringify(copy)]);
    if(userRows.length){
      // One set-based UPDATE instead of a serial network round trip per account.
      await client.query(`UPDATE users AS u SET username=x.username,password=x.password,rank=x.rank,xp=x.xp,avatar=x.avatar,birth_date=x.birth_date,gender=x.gender,bio=x.bio,email=x.email,vip_expires_at=x.vip_expires_at,is_premium=x.is_premium,profile_data=x.profile_data
        FROM jsonb_to_recordset($1::jsonb) AS x(id INTEGER,username TEXT,password TEXT,rank TEXT,xp INTEGER,avatar TEXT,birth_date DATE,gender TEXT,bio TEXT,email TEXT,vip_expires_at TIMESTAMP,is_premium BOOLEAN,profile_data JSONB)
        WHERE u.id=x.id`,[JSON.stringify(userRows)]);
    }
    await client.query("DELETE FROM filter_words");
    if(filterWords.length){
      await client.query("INSERT INTO filter_words(word,added_by) SELECT word,$2 FROM unnest($1::text[]) AS words(word) ON CONFLICT(word) DO NOTHING",[filterWords,addedBy]);
    }
    await client.query("COMMIT");
    if(state.settings&&Object.prototype.hasOwnProperty.call(state.settings,"legacy_state"))delete state.settings.legacy_state;
  }catch(error){
    await client.query("ROLLBACK").catch(rollbackError=>console.error("PostgreSQL persistence rollback failed:",rollbackError?.message||rollbackError));
    throw error;
  }finally{
    client.release();
  }
}

module.exports = { pool, initDB, loadState, persistState };
