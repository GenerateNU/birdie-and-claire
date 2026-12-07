import { RecommendationSetting, type RecommendationCondition } from "@/api/generated/types.gen";
import { Box, Chip, OptionTileGroup, SegmentedControl } from "@/design-system";
import {
  weatherConditions,
  weatherTilesForSetting,
  type WeatherTile,
} from "@/features/outfits/create-outfit/create-outfit-options";
import { StepScreen } from "@/features/outfits/create-outfit/step-screen";

type WeatherStepProps = {
  setting: RecommendationSetting;
  onSettingChange: (setting: RecommendationSetting) => void;
  weatherTile: WeatherTile | null;
  onWeatherTileChange: (tile: WeatherTile) => void;
  conditions: RecommendationCondition[];
  onConditionsChange: (conditions: RecommendationCondition[]) => void;
  onNext: () => void;
  onBack: () => void;
};

/** Indoors or outdoors, the weather, and for outdoors any conditions like rain. */
export function WeatherStep({
  setting,
  onSettingChange,
  weatherTile,
  onWeatherTileChange,
  conditions,
  onConditionsChange,
  onNext,
  onBack,
}: WeatherStepProps) {
  return (
    <StepScreen
      step="weather"
      title="What’s the weather looking like?"
      description={null}
      next={{ onClick: onNext, disabled: weatherTile === null }}
      onBack={onBack}
    >
      <Box className="flex flex-col items-center gap-xl">
        <SegmentedControl
          label="Setting"
          options={[
            { label: "Outdoors", value: RecommendationSetting.OUTDOORS },
            { label: "Indoors", value: RecommendationSetting.INDOORS },
          ]}
          value={setting}
          onValueChange={onSettingChange}
        />
        <OptionTileGroup
          accessibleLabel="Weather"
          options={weatherTilesForSetting(setting)}
          value={weatherTile}
          onValueChange={onWeatherTileChange}
        />
        {setting === RecommendationSetting.OUTDOORS && (
          <Box
            role="group"
            aria-label="Conditions"
            className="flex animate-fade-in flex-wrap justify-center gap-xs"
          >
            {weatherConditions.map(({ label, value }) => (
              <Chip
                key={value}
                label={label}
                selected={conditions.includes(value)}
                onSelectedChange={(selected) =>
                  onConditionsChange(
                    selected
                      ? [...conditions, value]
                      : conditions.filter((picked) => picked !== value),
                  )
                }
              />
            ))}
          </Box>
        )}
      </Box>
    </StepScreen>
  );
}
