import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from "typeorm";

/** One seat of an archived match. `userId` is null for a guest, a PIN seat or a WindBot seat. */
export type MatchReplayPlayer = {
	userId: string | null;
	team: number;
	position: number;
	isBot: boolean;
	winner: boolean;
};

/** One game of an archived match, in play order. */
export type MatchReplayGame = {
	winPosition: number;
	winReason: number;
	startedAt: string;
	endedAt: string | null;
};

/**
 * The replays of one finished match, kept in the replay bucket for bot training. The row is
 * written after the files are uploaded, so every key here points to an object that exists.
 * Keys are relative to the bucket: one `.yrp` per game (seed, decks and responses) and one
 * `.evrp` per match (every game message, private hints included).
 */
@Entity({ name: "match_replays" })
@Index("IDX_match_replays_created_at", ["createdAt"])
@Index("IDX_match_replays_ban_list_name", ["banListName"])
export class MatchReplayEntity {
	@PrimaryGeneratedColumn("uuid")
	id: string;

	@Index("IDX_match_replays_match_id", { unique: true })
	@Column({ name: "match_id", type: "character varying", length: 64 })
	matchId: string;

	@Column({ name: "room_id", type: "character varying", length: 64 })
	roomId: string;

	@Column({ name: "ban_list_name", type: "character varying", length: 128 })
	banListName: string;

	@Column({ type: "boolean" })
	ranked: boolean;

	@Column({ name: "best_of", type: "smallint" })
	bestOf: number;

	@Column({ name: "has_bot", type: "boolean" })
	hasBot: boolean;

	@Column({ type: "jsonb" })
	players: MatchReplayPlayer[];

	@Column({ type: "jsonb" })
	games: MatchReplayGame[];

	@Column({ name: "yrp_keys", type: "text", array: true })
	yrpKeys: string[];

	@Column({ name: "evrp_key", type: "text", nullable: true })
	evrpKey: string | null;

	@Column({ name: "total_bytes", type: "integer" })
	totalBytes: number;

	@Column({ name: "server_version", type: "character varying", length: 64, nullable: true })
	serverVersion: string | null;

	@CreateDateColumn({ name: "created_at", type: "timestamptz" })
	createdAt: Date;
}
