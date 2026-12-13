// The one place that maps the app's current talent into TalentContext.
// When persisted talent profiles land, replace this mapping (or pass a
// TalentContext straight to <InternetPulse>): the module itself is unchanged.
import type { Channel, CreatorOverview } from "../creator/types";
import type { TalentContext } from "./types";

export const talentIdFromChannels = (channels: Channel[]) =>
  channels
    .map((c) => `${c.platform}:${c.handle.toLowerCase()}`)
    .sort()
    .join("|");

export function talentFromCreator(
  o: CreatorOverview,
  channels: Channel[],
): TalentContext {
  return {
    id: talentIdFromChannels(channels) || `name:${o.name.toLowerCase()}`,
    name: o.name,
    kind: o.role,
    description: o.description?.slice(0, 600),
    keywords: o.tags.slice(0, 8).map((t) => t.slice(0, 60)),
    channels: channels.map(({ platform, handle, url }) => ({
      platform,
      handle,
      url,
    })),
  };
}
