import { MigrationInterface, QueryRunner } from "typeorm";

/** Index of the archived replays of finished matches, kept in the replay bucket. */
export class AddMatchReplays1790200000000 implements MigrationInterface {
	name = "AddMatchReplays1790200000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE IF NOT EXISTS "match_replays" (
				"id" uuid NOT NULL DEFAULT uuid_generate_v4(),
				"match_id" character varying(64) NOT NULL,
				"room_id" character varying(64) NOT NULL,
				"ban_list_name" character varying(128) NOT NULL,
				"ranked" boolean NOT NULL,
				"best_of" smallint NOT NULL,
				"has_bot" boolean NOT NULL,
				"players" jsonb NOT NULL,
				"games" jsonb NOT NULL,
				"yrp_keys" text array NOT NULL,
				"evrp_key" text,
				"total_bytes" integer NOT NULL,
				"server_version" character varying(64),
				"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
				CONSTRAINT "PK_match_replays_id" PRIMARY KEY ("id")
			)
		`);
		await queryRunner.query(
			`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_match_replays_match_id" ON "match_replays" ("match_id")`,
		);
		await queryRunner.query(
			`CREATE INDEX IF NOT EXISTS "IDX_match_replays_created_at" ON "match_replays" ("created_at")`,
		);
		await queryRunner.query(
			`CREATE INDEX IF NOT EXISTS "IDX_match_replays_ban_list_name" ON "match_replays" ("ban_list_name")`,
		);
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE IF EXISTS "match_replays"`);
	}
}
