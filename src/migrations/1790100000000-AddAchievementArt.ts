import { MigrationInterface, QueryRunner } from "typeorm";

type SeasonRow = {
	id: number;
	code: string;
	icon: string;
	name: string;
	description: string;
	art: string;
};

/**
 * Badge artwork per achievement. `art` is the folder of one badge revision in the assets
 * bucket (`achievements/<badge>-v<revision>/`, holding `128.webp` and `256.webp`), so a
 * client shows a new badge without shipping the image itself. Null keeps the `icon` glyph.
 * A revision is never overwritten: replacing a badge points the row at a new folder.
 */
const ART_BY_CODE: Array<[string, string]> = [
	["first_win", "first_win-v2"],
	["wins_10", "wins_10-v2"],
	["wins_50", "wins_50-v2"],
	["wins_100", "wins_100-v2"],
	["streak_3", "streak_3-v1"],
	["streak_5", "streak_5-v1"],
	["streak_10", "streak_10-v1"],
	["matches_100", "matches_100-v1"],
	["format_first_win:TCG", "format_first_win_tcg-v1"],
	["format_first_win:OCG", "format_first_win_ocg-v1"],
	["format_first_win:Edison", "format_first_win_edison-v1"],
	["format_first_win:JTP", "format_first_win_jtp-v1"],
	["format_first_win:Genesys", "format_first_win_genesys-v1"],
	["LIGHTNING_FIRST", "lightning_first-v1"],
	["LIGHTNING_PODIUM", "lightning_podium-v1"],
	["LIGHTNING_CHAMPION", "lightning_champion-v1"],
	["LIGHTNING_UNBEATEN", "lightning_unbeaten-v1"],
	["LIGHTNING_CHAMPION_5", "lightning_champion_5-v1"],
];

/**
 * Achievements of a ranked season, granted when the season closes. A player can hold one
 * several times: each award carries its season and, in `labels`, the ladder it was won on.
 * They pay no essence and no ranked points: the season prizes are paid apart.
 */
const SEASON_CATALOG: SeasonRow[] = [
	{
		id: 1201,
		code: "season_champion",
		icon: "👑",
		name: "Season champion",
		description: "Finish a ranked season first in a format",
		art: "season_champion-v1",
	},
	{
		id: 1202,
		code: "season_podium",
		icon: "🎖️",
		name: "Season podium",
		description: "Finish a ranked season second or third in a format",
		art: "season_podium-v1",
	},
	{
		id: 1203,
		code: "season_top_elo",
		icon: "📈",
		name: "Season peak",
		description: "Hold the highest rating of a format when a ranked season ends",
		art: "season_top_elo-v1",
	},
];

const artRef = (folder: string): string => `achievements/${folder}/`;

export class AddAchievementArt1790100000000 implements MigrationInterface {
	name = "AddAchievementArt1790100000000";

	public async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`ALTER TABLE "achievements" ADD COLUMN IF NOT EXISTS "art" character varying(128)`);
		for (const [code, folder] of ART_BY_CODE) {
			await queryRunner.query(`UPDATE "achievements" SET "art" = $1, "updated_at" = now() WHERE "code" = $2`, [
				artRef(folder),
				code,
			]);
		}
		// Keyed on the code: a re-run skips what is already seeded, while an id taken by some
		// other achievement fails loudly instead of leaving the code missing.
		for (const row of SEASON_CATALOG) {
			await queryRunner.query(
				`INSERT INTO "achievements" ("id", "code", "name", "description", "icon", "earned_points", "essence_reward", "art") VALUES ($1, $2, $3, $4, $5, 0, 0, $6) ON CONFLICT ("code") DO NOTHING`,
				[row.id, row.code, row.name, row.description, row.icon, artRef(row.art)],
			);
		}
	}

	public async down(queryRunner: QueryRunner): Promise<void> {
		const codes = SEASON_CATALOG.map((row) => row.code);
		await queryRunner.query(
			`DELETE FROM "user_achievements" WHERE "achievement_id" IN (SELECT "id" FROM "achievements" WHERE "code" = ANY($1))`,
			[codes],
		);
		await queryRunner.query(`DELETE FROM "achievements" WHERE "code" = ANY($1)`, [codes]);
		await queryRunner.query(`ALTER TABLE "achievements" DROP COLUMN IF EXISTS "art"`);
	}
}
