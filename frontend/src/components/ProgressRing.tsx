// Circular progress ring drawn with plain Views (no react-native-svg, which
// isn't in the installed app build, so this can ship as an over-the-air
// update). Two half-ring arcs are rotated inside two half-width clipping
// boxes: the right box reveals the first 180°, the left box the rest.
import { View } from "react-native";

interface Props {
  progress: number; // 0..1
  size: number;
  strokeWidth: number;
  color: string;
  trackColor: string;
}

export function ProgressRing({ progress, size, strokeWidth, color, trackColor }: Props) {
  const p = Math.max(0, Math.min(1, progress || 0));
  const angle = p * 360;
  const half = size / 2;
  const ring = {
    position: "absolute" as const,
    width: size,
    height: size,
    borderRadius: half,
    borderWidth: strokeWidth,
  };

  // Left half of a ring (coloured on its left side) rotated 45° so the arc
  // starts at 12 o'clock and ends at 6 o'clock. Rotating it further clockwise
  // sweeps it into the right-hand clip box.
  const rightSweep = Math.min(angle, 180);
  const leftSweep = Math.max(angle - 180, 0);

  return (
    <View style={{ width: size, height: size }}>
      <View style={[ring, { borderColor: trackColor }]} />
      {p > 0 && (
        <>
          <View
            style={{
              position: "absolute",
              left: half,
              top: 0,
              width: half,
              height: size,
              overflow: "hidden",
            }}
          >
            <View
              style={[
                ring,
                {
                  left: -half,
                  borderColor: "transparent",
                  borderLeftColor: color,
                  borderBottomColor: color,
                  transform: [{ rotate: `${45 + rightSweep}deg` }],
                },
              ]}
            />
          </View>
          {leftSweep > 0 && (
            <View
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: half,
                height: size,
                overflow: "hidden",
              }}
            >
              <View
                style={[
                  ring,
                  {
                    left: 0,
                    borderColor: "transparent",
                    borderRightColor: color,
                    borderTopColor: color,
                    transform: [{ rotate: `${45 + leftSweep}deg` }],
                  },
                ]}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}
