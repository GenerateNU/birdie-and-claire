import {
  CloudIcon,
  SnowflakeIcon,
  SunIcon,
  ThermometerColdIcon,
  ThermometerIcon,
  type Icon,
} from "@phosphor-icons/react";

import {
  RecommendationCondition,
  RecommendationSetting,
  RecommendationVibe,
  RecommendationWeather,
} from "@/api/generated/types.gen";
import casualOutingPhoto from "@/design-system/assets/occasions/casual-outing.png";
import nightOutPhoto from "@/design-system/assets/occasions/night-out.jpg";
import weddingPhoto from "@/design-system/assets/occasions/wedding.jpg";
import workDayPhoto from "@/design-system/assets/occasions/work-day.jpg";
import casualPhoto from "@/design-system/assets/vibes/casual.jpg";
import chicPhoto from "@/design-system/assets/vibes/chic.jpg";
import colorfulPhoto from "@/design-system/assets/vibes/colorful.jpg";
import professionalPhoto from "@/design-system/assets/vibes/professional.jpg";

export type Step =
  | "intro"
  | "occasion"
  | "questions-intro"
  | "weather"
  | "vibe"
  | "specifics"
  | "custom"
  | "review"
  | "results";

export const barSteps = [
  { step: "weather", label: "Weather" },
  { step: "vibe", label: "Vibe" },
  { step: "specifics", label: "Specific\nitems" },
  { step: "custom", label: "Additional\ninformation" },
] as const;

export type BarStep = (typeof barSteps)[number]["step"];

export const occasions = [
  { name: "Work Day", src: workDayPhoto },
  { name: "Wedding", src: weddingPhoto },
  { name: "Casual Outing", src: casualOutingPhoto },
  { name: "Night Out", src: nightOutPhoto },
];

export type WeatherTile = "hot" | "warm" | "cool" | "cold" | "freezing";

export const weatherTiles: { value: WeatherTile; label: string; subtitle: string; icon: Icon }[] = [
  { value: "hot", label: "Hot", subtitle: "80° and up", icon: SunIcon },
  { value: "warm", label: "Warm", subtitle: "65° - 80°", icon: ThermometerIcon },
  { value: "cool", label: "Cool", subtitle: "50° - 65°", icon: CloudIcon },
  { value: "cold", label: "Cold", subtitle: "35° - 50°", icon: ThermometerColdIcon },
  { value: "freezing", label: "Freezing", subtitle: "Below 35°", icon: SnowflakeIcon },
];

export function weatherTilesForSetting(setting: RecommendationSetting) {
  return setting === RecommendationSetting.INDOORS
    ? weatherTiles.filter((tile) => tile.value !== "freezing")
    : weatherTiles;
}

// Cool and freezing send the API's nearest values, chilly and cold.
export const tileToApiWeather: Record<WeatherTile, RecommendationWeather> = {
  hot: RecommendationWeather.HOT,
  warm: RecommendationWeather.WARM,
  cool: RecommendationWeather.CHILLY,
  cold: RecommendationWeather.COLD,
  freezing: RecommendationWeather.COLD,
};

export const weatherConditions = [
  { label: "Humid", value: RecommendationCondition.HUMID },
  { label: "Rainy", value: RecommendationCondition.RAINY },
  { label: "Snowy", value: RecommendationCondition.SNOWY },
  { label: "Stormy", value: RecommendationCondition.STORMY },
  { label: "Windy", value: RecommendationCondition.WINDY },
];

export const vibeCards = [
  { vibe: RecommendationVibe.COLORFUL, label: "Colorful", src: colorfulPhoto },
  { vibe: RecommendationVibe.PROFESSIONAL, label: "Professional", src: professionalPhoto },
  { vibe: RecommendationVibe.CHIC, label: "Chic", src: chicPhoto },
  { vibe: RecommendationVibe.CASUAL, label: "Casual", src: casualPhoto },
];

export type SpecificsAnswer = "yes" | "no";

export const specificsOptions: { label: string; subtitle: string; value: SpecificsAnswer }[] = [
  { label: "Yes", subtitle: "Bring me to the Birdie & Claire catalog", value: "yes" },
  { label: "No", subtitle: "Continue to styling", value: "no" },
];
