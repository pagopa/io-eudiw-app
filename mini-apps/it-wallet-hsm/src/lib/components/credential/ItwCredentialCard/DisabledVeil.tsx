import { Rect, Size } from '@shopify/react-native-skia';
import Color from 'color';
import { memo } from 'react';

const DISABLED_VEIL_OPACITY = 0.4;

/**
 * Returns the color that an element drawn with `color` gets once covered by {@link DisabledVeil}.
 * Useful for React Native elements (e.g. texts) which are drawn above the Skia canvas.
 */
export const getDisabledColor = (color: string, veilColor = '#FFFFFF') =>
  Color(color).grayscale().mix(Color(veilColor), DISABLED_VEIL_OPACITY).hex();

type SkiaDisabledVeilProps = Size & { veilColor?: string };

/**
 * Greys out everything drawn before it: a `color` blend layer removes the saturation
 * while keeping the luminosity, then a translucent veil lightens the result.
 * Must be placed inside a Skia Canvas.
 */
export const DisabledVeil = memo(
  ({ height, veilColor = '#FFFFFF', width }: SkiaDisabledVeilProps) => (
    <>
      <Rect
        blendMode="color"
        color="#FFFFFF"
        height={height}
        width={width}
        x={0}
        y={0}
      />
      <Rect
        color={veilColor}
        height={height}
        opacity={DISABLED_VEIL_OPACITY}
        width={width}
        x={0}
        y={0}
      />
    </>
  )
);
