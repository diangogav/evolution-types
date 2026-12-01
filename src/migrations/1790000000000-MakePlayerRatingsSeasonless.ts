import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A player's Elo is continuous: it no longer restarts with each season. The
 * rating row is keyed by (user, rank) alone, and `rating_history` keeps the
 * season every match was played in, so a season's numbers stay derivable.
 *
 * The move is only safe while each (user, rank) holds a single row, which is
 * the case as long as Elo has lived through one season. The guard below stops
 * the migration instead of picking a row when that is not true.
 *
 * Code that still reads or writes `player_ratings.season` fails loudly against
 * the new shape, which is the point: an old game server left running must not
 * quietly start every player at the initial rating in a new season.
 */
export class MakePlayerRatingsSeasonless1790000000000 implements MigrationInterface {
	name = "MakePlayerRatingsSeasonless1790000000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		const duplicates: { count: string }[] = await queryRunner.query(
			`SELECT COUNT(*) AS count FROM (
				SELECT 1 FROM "player_ratings" GROUP BY "user_id", "rank_id" HAVING COUNT(*) > 1
			) AS repeated`,
		);
		if (Number(duplicates[0]?.count ?? 0) > 0) {
			throw new Error(
				`player_ratings holds ${duplicates[0].count} (user, rank) pairs with more than one season row; merge them before dropping the season.`,
			);
		}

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
	 * rating; a per-season restart would need a replay of `rating_history`.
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
