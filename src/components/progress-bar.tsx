import { View } from 'react-native';

type ProgressBarProps = {
  /** 0 to 1. */
  value: number;
  /** Read aloud, e.g. "3 of 8 tasks done". */
  label: string;
};

/** A thin rounded bar; the filled part uses the accent colour. */
export function ProgressBar({ value, label }: ProgressBarProps) {
  const ratio = Math.min(1, Math.max(0, value));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}
      className="h-[8px] overflow-hidden rounded-full bg-sunken"
    >
      <View className="h-full rounded-full bg-accent" style={{ width: `${ratio * 100}%` }} />
    </View>
  );
}
