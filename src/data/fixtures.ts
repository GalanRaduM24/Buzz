// Isolated frontend fixtures. These are illustrative stories, not live reporting.
export const images = {
  crowd: "/media/crowd.jpg",
  vinyl: "/media/vinyl.jpg",
  artist: "/media/artist.jpg",
  festival: "/media/festival.jpg",
  studio: "/media/studio.jpg",
  sea: "/media/sea.jpg",
};
export interface Story {
  id: string;
  title: string;
  description: string;
  image: string;
  topic: string;
  platform: string;
  momentum: number;
  sources: number;
  sentiment: string;
  age: number;
}
export const stories: Story[] = [
  {
    id: "nostalgia",
    title: "The past is having a moment.",
    description:
      "Old songs. New memories. Creators are turning nostalgia into the internet’s most powerful connection.",
    image: images.vinyl,
    topic: "Music & culture",
    platform: "TikTok",
    momentum: 340,
    sources: 128,
    sentiment: "Positive",
    age: 2,
  },
  {
    id: "festival",
    title: "The crowd is the main character.",
    description:
      "Unfiltered festival moments are outperforming the perfectly polished recap.",
    image: images.crowd,
    topic: "Live music",
    platform: "Instagram",
    momentum: 218,
    sources: 86,
    sentiment: "Positive",
    age: 8,
  },
  {
    id: "pov",
    title: "One little POV. A whole conversation.",
    description:
      "Personal perspectives give familiar songs an entirely new meaning.",
    image: images.artist,
    topic: "Creator culture",
    platform: "TikTok",
    momentum: 174,
    sources: 63,
    sentiment: "Mixed",
    age: 16,
  },
  {
    id: "studio",
    title: "Let them into the studio.",
    description:
      "The unfinished take is becoming the most interesting part of the release.",
    image: images.studio,
    topic: "Music & culture",
    platform: "YouTube",
    momentum: 142,
    sources: 54,
    sentiment: "Positive",
    age: 36,
  },
  {
    id: "rediscovery",
    title: "Your next hit might already exist.",
    description:
      "Artists are finding a new audience by revisiting the songs that started it all.",
    image: images.festival,
    topic: "Music & culture",
    platform: "Instagram",
    momentum: 92,
    sources: 41,
    sentiment: "Positive",
    age: 50,
  },
];
export const momentumData = [
  { day: "Mon", mentions: 120, previous: 95 },
  { day: "Tue", mentions: 180, previous: 135 },
  { day: "Wed", mentions: 155, previous: 125 },
  { day: "Thu", mentions: 310, previous: 180 },
  { day: "Fri", mentions: 285, previous: 150 },
  { day: "Sat", mentions: 520, previous: 240 },
  { day: "Sun", mentions: 740, previous: 275 },
];
