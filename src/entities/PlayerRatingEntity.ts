import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

/**
 * A player's Elo in one ladder. It is continuous across seasons, so the row
 * carries no season: `rating_history` records the season of every match.
 * `gamesPlayed` and `peak` are lifetime values for the same reason.
 */
@Entity("player_ratings")
@Index("IDX_player_ratings_user_rank", ["userId", "rankId"], { unique: true })
export class PlayerRatingEntity {
	@PrimaryGeneratedColumn("uuid")
	id: string;

	@Column({ name: "user_id" })
	userId: string;

	@Column({ name: "rank_id" })
	rankId: string;

	@Column({ default: 1000 })
	rating: number;

	@Column({ name: "games_played", default: 0 })
	gamesPlayed: number;

	@Column({ default: 1000 })
	peak: number;

	@CreateDateColumn({ name: "created_at" })
	createdAt: Date;

	@UpdateDateColumn({ name: "updated_at" })
	updatedAt: Date;
}
