import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";

test("reader engagement migration enforces relationships, idempotency, and event outcomes", async () => {
	const schema = await readFile(new URL("../migrations/001_reader_engagement.sql", import.meta.url), "utf8");
	const db = new DatabaseSync(":memory:");
	try {
		db.exec("PRAGMA foreign_keys = ON");
		db.exec("CREATE TABLE users (id TEXT PRIMARY KEY); CREATE TABLE ec_posts (id TEXT PRIMARY KEY); CREATE TABLE _emdash_bylines (id TEXT PRIMARY KEY, slug TEXT, display_name TEXT, translation_group TEXT)");
		db.exec(schema);
		db.prepare("INSERT INTO users (id) VALUES (?)").run("reader-1");
		db.prepare("INSERT INTO ec_posts (id) VALUES (?)").run("post-1");
		db.prepare("INSERT INTO _emdash_bylines (id,slug,display_name,translation_group) VALUES (?,?,?,?)").run("author-1", "author", "Author", "author-group");

		const like = db.prepare("INSERT INTO mrkrn_article_likes (post_id,user_id) VALUES (?,?) ON CONFLICT (post_id,user_id) DO NOTHING");
		like.run("post-1", "reader-1");
		like.run("post-1", "reader-1");
		assert.equal((db.prepare("SELECT COUNT(*) AS count FROM mrkrn_article_likes").get() as { count: number }).count, 1);
		db.prepare("DELETE FROM mrkrn_article_likes WHERE post_id=? AND user_id=?").run("post-1", "reader-1");
		assert.equal((db.prepare("SELECT COUNT(*) AS count FROM mrkrn_article_likes").get() as { count: number }).count, 0);

		const save = db.prepare("INSERT INTO mrkrn_saved_articles (post_id,user_id) VALUES (?,?) ON CONFLICT (post_id,user_id) DO NOTHING");
		save.run("post-1", "reader-1");
		save.run("post-1", "reader-1");
		assert.equal((db.prepare("SELECT COUNT(*) AS count FROM mrkrn_saved_articles").get() as { count: number }).count, 1);

		const follow = db.prepare("INSERT INTO mrkrn_author_follows (author_key,user_id) VALUES (?,?) ON CONFLICT (author_key,user_id) DO NOTHING");
		follow.run("author-group", "reader-1");
		follow.run("author-group", "reader-1");
		assert.equal((db.prepare("SELECT COUNT(*) AS count FROM mrkrn_author_follows").get() as { count: number }).count, 1);
		db.prepare("DELETE FROM mrkrn_author_follows WHERE author_key=? AND user_id=?").run("author-group", "reader-1");
		assert.equal((db.prepare("SELECT COUNT(*) AS count FROM mrkrn_author_follows").get() as { count: number }).count, 0);

		const share = db.prepare("INSERT INTO mrkrn_share_events (id,post_id,channel,outcome) VALUES (?,?,?,?) ON CONFLICT (id) DO NOTHING");
		share.run("event-1", "post-1", "whatsapp", "initiated");
		share.run("event-1", "post-1", "whatsapp", "initiated");
		share.run("event-2", "post-1", "native", "completed");
		assert.equal((db.prepare("SELECT COUNT(*) AS count FROM mrkrn_share_events").get() as { count: number }).count, 2);
		assert.throws(() => share.run("event-3", "post-1", "facebook", "completed"));
		assert.throws(() => like.run("post-1", "missing-user"));
	} finally {
		db.close();
	}
});
