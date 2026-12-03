import { PropsWithChildren, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  LayoutChangeEvent,
  StyleSheet,
  View
} from 'react-native';

/**
 * Shrinks the screen when the keyboard is shown, so the content can be scrolled and the inputs are not covered.
 * The screen isn't resized by the system: iOS never does it and Android has edge-to-edge enabled.
 * The offset is the distance of the screen from the top of the window, e.g. the header height.
 */
type Props = PropsWithChildren<{
  /**
   * Called when the layout of the screen changes, e.g. when it shrinks because the keyboard is shown
   */
  onLayout?: (event: LayoutChangeEvent) => void;
}>;

export const KeyboardAvoidingScreen = ({ children, onLayout }: Props) => {
  const ref = useRef<View>(null);
  const [offset, setOffset] = useState(0);

  return (
    <View
      onLayout={() => ref.current?.measureInWindow((_, y) => setOffset(y))}
      ref={ref}
      style={styles.container}
    >
      <KeyboardAvoidingView
        behavior="padding"
        keyboardVerticalOffset={offset}
        style={styles.container}
      >
        {/* Absolutely positioned children (e.g. IOScrollView footer actions) ignore the padding, so they need a shrinking parent */}
        <View onLayout={onLayout} style={styles.container}>
          {children}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  }
});
