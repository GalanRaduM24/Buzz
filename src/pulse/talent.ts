// The one place that maps the selected persisted talent into TalentContext.
import type { Channel, CreatorOverview } from "../creator/types";
import type { PublicSnapshot } from "../creator/publicData";
import type { TalentContext } from "./types";

export const talentIdFromChannels = (
  channels: ReadonlyArray<{ platform: string; handle: string }>,
) =>
  channels
    .map((c) => `${c.platform}:${c.handle.toLowerCase()}`)
    .sort()
    .join("|");

export function talentFromCreator(
  o: CreatorOverview,
  channels: Channel[],
  persisted?: PublicSnapshot | null,
): TalentContext {
  const profile = persisted?.talent.profile;
  const selectedChannels = persisted?.accounts.length
    ? persisted.accounts
    : channels;
  const stableChannels = selectedChannels.map(({ platform, handle, url }) => ({
    platform,
    handle,
    url,
  }));
  const isLive = Boolean(persisted);
  const profileKeywords = profile?.keywords
    ?.slice(0, 8)
    .map((keyword) => keyword.slice(0, 60));
  const base: TalentContext = {
    id:
      persisted?.talent.id ||
      talentIdFromChannels(channels) ||
      `name:${o.name.toLowerCase()}`,
    name: persisted?.talent.name || o.name,
    kind:
      profile?.kind ||
      (persisted?.talent.origin === "global-records"
        ? "Global Records artist"
        : o.role),
    description:
      profile?.description?.slice(0, 600) ||
      (isLive ? undefined : o.description?.slice(0, 600)),
    aliases: profile?.aliases?.slice(0, 4),
    keywords: profileKeywords?.length
      ? profileKeywords
      : isLive
        ? stableChannels
            .map((channel) => channel.handle)
            .slice(0, 8)
            .map((keyword) => keyword.slice(0, 60))
        : o.tags.slice(0, 8).map((tag) => tag.slice(0, 60)),
    excludeTerms: profile?.excludeTerms?.slice(0, 6),
    locale: profile?.locale,
    wikipedia: profile?.wikipedia,
    channels: stableChannels,
  };
  return base;
}
