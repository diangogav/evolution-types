import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A player's Elo is continuous: it no longer restarts with each season. The
 * rating row is keyed by (user, rank) alone, and `rating_history` keeps the
 * season every match was played in, so a season's numbers stay derivable.
 *
 * A database whose Elo has lived through one season holds one row per
 * (user, rank) and only loses the column. Where a pair has a row per season,
 * the rows are merged into one continuous rating: the initial rating plus
 * every delta in `rating_history`, with the running-maximum peak and the games
 * count, exactly as the annulment path projects a rating. A merged pair with
 * no history keeps its latest season's row as it is.
 *
 * Code that still reads or writes `player_ratings.season` fails loudly against
 * the new shape, which is the point: an old game server left running must not
 * quietly start every player at the initial rating in a new season.
 */
export class MakePlayerRatingsSeasonless1790000000000 implements MigrationInterface {
	name = "MakePlayerRatingsSeasonless1790000000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		// The latest season's row of every pair that has more than one.
		await queryRunner.query(
			`CREATE TEMP TABLE "player_ratings_merged" AS
			 SELECT DISTINCT ON (pr."user_id", pr."rank_id") pr."id", pr."user_id", pr."rank_id"
			 FROM "player_ratings" pr
			 WHERE (pr."user_id", pr."rank_id") IN (
			   SELECT "user_id", "rank_id" FROM "player_ratings"
			   GROUP BY "user_id", "rank_id" HAVING COUNT(*) > 1
			 )
			 ORDER BY pr."user_id", pr."rank_id", pr."season" DESC`,
		);
		await queryRunner.query(
			`UPDATE "player_ratings" pr
			 SET "rating" = replay."rating", "games_played" = replay."games_played", "peak" = replay."peak"
			 FROM "player_ratings_merged" merged
			 JOIN (
			   SELECT steps."user_id", steps."rank_id",
			          (1000 + SUM(steps."delta"))::int AS "rating",
			          GREATEST(1000, MAX(steps."rating_after"))::int AS "peak",
			          GREATEST(
			            COUNT(*) FILTER (WHERE steps."kind" = 'applied')
			            - COUNT(*) FILTER (WHERE steps."kind" = 'reversal')
			            + COUNT(*) FILTER (WHERE steps."kind" = 'reinstatement'),
			            0
			          )::int AS "games_played"
			   FROM (
			     SELECT h."user_id", h."rank_id", h."kind", h."delta",
			            1000 + SUM(h."delta") OVER (
			              PARTITION BY h."user_id", h."rank_id" ORDER BY h."created_at" ASC, h."id" ASC
			            ) AS "rating_after"
			     FROM "rating_history" h
			   ) steps
			   GROUP BY steps."user_id", steps."rank_id"
			 ) replay ON replay."user_id" = merged."user_id" AND replay."rank_id" = merged."rank_id"
			 WHERE pr."id" = merged."id"`,
		);
		await queryRunner.query(
			`DELETE FROM "player_ratings" pr
			 USING "player_ratings_merged" merged
			 WHERE pr."user_id" = merged."user_id" AND pr."rank_id" = merged."rank_id" AND pr."id" <> merged."id"`,
		);
		await queryRunner.query(`DROP TABLE "player_ratings_merged"`);

		await queryRunner.query(`DROP INDEX IF EXISTS "IDX_player_ratings_user_rank_season"`);
		// Left over from before ranks had ids; it also covers the season column.
		await queryRunner.query(`DROP INDEX IF EXISTS "IDX_b7572760014b333b1477ae0dcf"`);
		await queryRunner.query(`ALTER TABLE "player_ratings" DROP COLUMN "season"`);
		await queryRunner.query(
			`CREATE UNIQUE INDEX "IDX_player_ratings_user_rank" ON "player_ratings" ("user_id", "rank_id")`,
		);
	}

	/**
	 * Puts every rating back on the latest season with rated matches, the one
	 * the rows described before the move. Matches rated after it stay in the
	 * rating, and rows merged on the way up are not split again: a per-season
	 * restart would need a replay of `rating_history`.
	 */
	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP INDEX IF EXISTS "IDX_player_ratings_user_rank"`);
		await queryRunner.query(`ALTER TABLE "player_ratings" ADD "season" integer`);
		await queryRunner.query(
			`UPDATE "player_ratings" SET "season" = COALESCE((SELECT MAX("season") FROM "rating_history"), 1)`,
		);
		await queryRunner.query(`ALTER TABLE "player_ratings" ALTER COLUMN "season" SET NOT NULL`);
		await queryRunner.query(
			`CREATE UNIQUE INDEX "IDX_player_ratings_user_rank_season" ON "player_ratings" ("user_id", "rank_id", "season")`,
		);
	}
}
