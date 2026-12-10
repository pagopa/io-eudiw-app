import { IOColors } from '@pagopa/io-app-design-system';
import { Canvas } from '@shopify/react-native-skia';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useFocusRemountKey } from '../../../hooks/useFocusRemountKey';
import { useLayoutSize } from '../../../hooks/useLayoutSize';
import {
  SkiaCardCornerOverlay,
  SkiaCardOverlay,
  SkiaCardPatternOverlay
} from './CardOverlay';
import { CredentialCardConfig } from './config';
import { DisabledVeil } from './DisabledVeil';
import { SkiaGradientBackground } from './GradientBackground';

type Props = Pick<CredentialCardConfig, 'background' | 'color' | 'overlay'> & {
  /**
   * When set, the background is greyed out with a veil of this color
   */
  disabledVeilColor?: string;
};

export const CardBackground = memo(
  ({ background, color, disabledVeilColor, overlay }: Props) => {
    const { onLayout, size } = useLayoutSize();
    // Skia's Canvas can fail to paint after a transition, leaving the card with
    // only its white base color: see useFocusRemountKey
    const remountKey = useFocusRemountKey();

    return (
      <View
        onLayout={onLayout}
        style={[StyleSheet.absoluteFill, { backgroundColor: IOColors.white }]}
      >
        <Canvas
          key={remountKey}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        >
          <SkiaGradientBackground bg={background} {...size} />
          {overlay?.showCornerOverlay && (
            <SkiaCardCornerOverlay color={color} {...size} />
          )}
          {overlay?.pattern && (
            <SkiaCardPatternOverlay src={overlay.pattern} {...size} />
          )}
          {overlay?.card && <SkiaCardOverlay src={overlay.card} {...size} />}
          {disabledVeilColor && (
            <DisabledVeil veilColor={disabledVeilColor} {...size} />
          )}
        </Canvas>
      </View>
    );
  }
);
