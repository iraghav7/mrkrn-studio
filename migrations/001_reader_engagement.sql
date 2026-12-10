-- MRKRN reader engagement. Apply explicitly with Wrangler before deploying
-- code that reads these tables. This is separate from EmDash's own migrations.
CREATE TABLE IF NOT EXISTS mrkrn_article_likes (
	post_id TEXT NOT NULL REFERENCES ec_posts(id) ON DELETE CASCADE,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_mrkrn_article_likes_user_created
	ON mrkrn_article_likes(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS mrkrn_saved_articles (
	post_id TEXT NOT NULL REFERENCES ec_posts(id) ON DELETE CASCADE,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_mrkrn_saved_articles_user_created
	ON mrkrn_saved_articles(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS mrkrn_author_follows (
	author_key TEXT NOT NULL,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	created_at TEXT NOT NULL DEFAULT (datetime('now')),
	PRIMARY KEY (author_key, user_id)
);

CREATE INDEX IF NOT EXISTS idx_mrkrn_author_follows_user_created
	ON mrkrn_author_follows(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS mrkrn_share_events (
	id TEXT PRIMARY KEY,
	post_id TEXT NOT NULL REFERENCES ec_posts(id) ON DELETE CASCADE,
	channel TEXT NOT NULL CHECK (channel IN ('copy', 'native', 'whatsapp', 'facebook', 'x', 'telegram', 'email')),
	outcome TEXT NOT NULL CHECK (
		(channel IN ('copy', 'native') AND outcome = 'completed') OR
		(channel IN ('whatsapp', 'facebook', 'x', 'telegram', 'email') AND outcome = 'initiated')
	),
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_mrkrn_share_events_post_created
	ON mrkrn_share_events(post_id, created_at DESC);

-- Short-lived, keyed IP hashes support basic share-event rate limiting without
-- storing raw network addresses. Rows are pruned by the share endpoint.
CREATE TABLE IF NOT EXISTS mrkrn_share_rate_limits (
	actor_hash TEXT NOT NULL,
	window_start INTEGER NOT NULL,
	attempts INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (actor_hash, window_start)
);
