import type { MiniProfileCosmetics } from "@/lib/queries/cosmetics";

export type QueueAvatarAppearance = Pick<MiniProfileCosmetics, "ring" | "frame">;
