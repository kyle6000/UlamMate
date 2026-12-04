import React, { useEffect, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  Path,
  Rect,
} from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

export interface AnimatedPalayokSplashProps {
  /** True when app initialization (SQLite, theme, orientation) has completed */
  isReady: boolean;
  /** Called once the splash container has laid out so native SplashScreen.hideAsync() can fire */
  onLayoutReady?: () => void;
  /** Called after the 220ms fade+scale exit animation completes */
  onFinish: () => void;
  /** Minimum showcase duration in ms (1200–1500ms) */
  minDurationMs?: number;
}

const ICON_SIZE = 200;

export const AnimatedPalayokSplash: React.FC<AnimatedPalayokSplashProps> = ({
  isReady,
  onLayoutReady,
  onFinish,
  minDurationMs = 1550,
}) => {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const hasLaidOut = useRef(false);
  const exitStarted = useRef(false);
  const mountTimeRef = useRef(Date.now());

  // Container exit shared values
  const containerOpacity = useSharedValue(1);
  const containerScale = useSharedValue(1);

  // Palayok simmering motion (UI thread)
  const potTranslateY = useSharedValue(0);
  const potScale = useSharedValue(1);
  const potRotate = useSharedValue(-2);

  // Subtle lid/toque simmer bounce
  const lidBounceY = useSharedValue(0);

  // 3 rising steam wisps (translateY upward + opacity fade loop)
  const steam1Y = useSharedValue(0);
  const steam1Opacity = useSharedValue(0.85);
  const steam2Y = useSharedValue(0);
  const steam2Opacity = useSharedValue(0.75);
  const steam3Y = useSharedValue(0);
  const steam3Opacity = useSharedValue(0.65);

  useEffect(() => {
    const sine = Easing.inOut(Easing.sin);

    potTranslateY.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 750, easing: sine }),
        withTiming(0, { duration: 750, easing: sine })
      ),
      -1,
      false
    );

    potScale.value = withRepeat(
      withSequence(
        withTiming(1.03, { duration: 850, easing: sine }),
        withTiming(1, { duration: 850, easing: sine })
      ),
      -1,
      false
    );

    potRotate.value = withRepeat(
      withSequence(
        withTiming(2, { duration: 900, easing: sine }),
        withTiming(-2, { duration: 900, easing: sine })
      ),
      -1,
      false
    );

    lidBounceY.value = withRepeat(
      withSequence(
        withTiming(-3, { duration: 420, easing: sine }),
        withTiming(0, { duration: 420, easing: sine })
      ),
      -1,
      false
    );

    steam1Y.value = withRepeat(
      withSequence(
        withTiming(-16, { duration: 1100, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 0 })
      ),
      -1,
      false
    );
    steam1Opacity.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 300 }),
        withTiming(0, { duration: 800 }),
        withTiming(0.85, { duration: 0 })
      ),
      -1,
      false
    );

    steam2Y.value = withDelay(
      320,
      withRepeat(
        withSequence(
          withTiming(-14, { duration: 1050, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 0 })
        ),
        -1,
        false
      )
    );
    steam2Opacity.value = withDelay(
      320,
      withRepeat(
        withSequence(
          withTiming(0.9, { duration: 280 }),
          withTiming(0, { duration: 770 }),
          withTiming(0.75, { duration: 0 })
        ),
        -1,
        false
      )
    );

    steam3Y.value = withDelay(
      600,
      withRepeat(
        withSequence(
          withTiming(-12, { duration: 950, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 0 })
        ),
        -1,
        false
      )
    );
    steam3Opacity.value = withDelay(
      600,
      withRepeat(
        withSequence(
          withTiming(0.8, { duration: 250 }),
          withTiming(0, { duration: 700 }),
          withTiming(0.65, { duration: 0 })
        ),
        -1,
        false
      )
    );
  }, [
    lidBounceY,
    potRotate,
    potScale,
    potTranslateY,
    steam1Opacity,
    steam1Y,
    steam2Opacity,
    steam2Y,
    steam3Opacity,
    steam3Y,
  ]);

  useEffect(() => {
    if (!isReady || exitStarted.current) return;

    const elapsed = Date.now() - mountTimeRef.current;
    const remaining = Math.max(0, minDurationMs - elapsed);

    const timer = setTimeout(() => {
      if (exitStarted.current) return;
      exitStarted.current = true;
      containerScale.value = withTiming(1.06, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      });
      containerOpacity.value = withTiming(
        0,
        { duration: 220, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) {
            runOnJS(onFinish)();
          }
        }
      );
    }, remaining);

    return () => clearTimeout(timer);
  }, [containerOpacity, containerScale, isReady, minDurationMs, onFinish]);

  const containerAnimStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const potAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: potTranslateY.value },
      { scale: potScale.value },
      { rotate: `${potRotate.value}deg` },
    ],
  }));

  const lidAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lidBounceY.value }],
  }));

  const steam1Style = useAnimatedStyle(() => ({
    opacity: steam1Opacity.value,
    transform: [{ translateY: steam1Y.value }],
  }));

  const steam2Style = useAnimatedStyle(() => ({
    opacity: steam2Opacity.value,
    transform: [{ translateY: steam2Y.value }],
  }));

  const steam3Style = useAnimatedStyle(() => ({
    opacity: steam3Opacity.value,
    transform: [{ translateY: steam3Y.value }],
  }));

  const iconHeight = Math.round(ICON_SIZE * (325 / 380));

  return (
    <Animated.View
      onLayout={() => {
        if (!hasLaidOut.current) {
          hasLaidOut.current = true;
          onLayoutReady?.();
        }
      }}
      style={[
        StyleSheet.absoluteFill,
        styles.root,
        { width, height, backgroundColor: colors.background },
        containerAnimStyle,
      ]}
    >
      <View style={[styles.centerStage, { width: ICON_SIZE, height: iconHeight }]}>
        {/* Rising Steam Wisps (UI Thread) */}
        <Animated.View style={[StyleSheet.absoluteFill, steam1Style]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="66 36 380 325">
            <Path
              d="M 241,182 C 238,158 214,138 218,106 C 222,74 252,52 276,66 C 296,78 294,104 276,108 C 264,111 258,100 266,92 C 272,86 266,76 254,82 C 238,90 240,118 250,144 C 255,158 256,170 255,182 Z"
              fill="#FCE8C8"
              stroke="#E2B07E"
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, steam2Style]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="66 36 380 325">
            <Path
              d="M 285,182 C 286,162 296,142 312,130 C 326,120 340,128 336,142 C 333,152 321,152 321,143 C 321,138 315,138 309,145 C 300,155 297,169 296,182 Z"
              fill="#FCE8C8"
              stroke="#E2B07E"
              strokeWidth={2.2}
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, steam3Style]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="66 36 380 325">
            <Circle cx="206" cy="85" r="4" fill="#FFF5E1" stroke="#E2B07E" strokeWidth={1.5} />
            <Path
              d="M 223,142 L 225.8,148.2 L 232,151 L 225.8,153.8 L 223,160 L 220.2,153.8 L 214,151 L 220.2,148.2 Z"
              fill="#FFF5E1"
              stroke="#E2B07E"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>

        {/* Simmering Palayok Pot (UI Thread) */}
        <Animated.View style={[StyleSheet.absoluteFill, potAnimStyle]}>
          <Svg width="100%" height="100%" viewBox="66 36 380 325">
            <Defs>
              <ClipPath id="splashStewClip">
                <Ellipse cx="256" cy="191" rx="79" ry="12" />
              </ClipPath>
            </Defs>

            {/* Silver Ladle */}
            <G x={316} y={194} rotation={34}>
              <Rect
                x="-8"
                y="-92"
                width="16"
                height="106"
                rx="8"
                fill="#D6D9DE"
                stroke="#432113"
                strokeWidth={5.5}
              />
              <Line
                x1="-2.5"
                y1="-82"
                x2="-2.5"
                y2="-16"
                stroke="#FFFFFF"
                strokeWidth={3.5}
                strokeLinecap="round"
              />
            </G>

            {/* Ear Handles */}
            <Path
              d="M 164,212 C 132,206 130,257 168,261"
              fill="#C9643B"
              stroke="#432113"
              strokeWidth={6.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path d="M 161,223 C 147,221 147,245 163,247 Z" fill="#432113" />

            <Path
              d="M 348,212 C 380,206 382,257 344,261"
              fill="#C9643B"
              stroke="#432113"
              strokeWidth={6.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path d="M 351,223 C 365,221 365,245 349,247 Z" fill="#432113" />

            {/* Terracotta Pot Body */}
            <Path
              d="M 163,203 C 144,246 153,330 256,334 C 359,330 368,246 349,203 Z"
              fill="#C9643B"
            />
            <Path
              d="M 343,208 C 356,248 346,322 256,330 C 220,330 192,320 176,304 C 202,316 232,320 264,316 C 324,308 338,256 332,210 Z"
              fill="#A84B27"
            />
            <Path
              d="M 176,226 C 170,246 171,268 179,286"
              fill="none"
              stroke="#E9946B"
              strokeWidth={6.5}
              strokeLinecap="round"
            />
            <Path
              d="M 163,203 C 144,246 153,330 256,334 C 359,330 368,246 349,203 Z"
              fill="none"
              stroke="#432113"
              strokeWidth={6.5}
              strokeLinejoin="round"
            />

            {/* Pot Rim & Stew */}
            <Ellipse
              cx="256"
              cy="192"
              rx="96"
              ry="20"
              fill="#C9643B"
              stroke="#432113"
              strokeWidth={6.5}
            />
            <Ellipse
              cx="256"
              cy="191"
              rx="79"
              ry="12"
              fill="#E67822"
              stroke="#432113"
              strokeWidth={4.5}
            />

            <G clipPath="url(#splashStewClip)">
              <Ellipse cx="235" cy="192" rx="28" ry="6" fill="#F5A43B" />
              <Ellipse cx="282" cy="191" rx="22" ry="5" fill="#F5A43B" />
              <Circle cx="212" cy="191" r="6.5" fill="#5A9B3B" stroke="#432113" strokeWidth={2.5} />
              <Circle cx="252" cy="195" r="7" fill="#5A9B3B" stroke="#432113" strokeWidth={2.5} />
              <Circle cx="294" cy="192" r="6" fill="#5A9B3B" stroke="#432113" strokeWidth={2.5} />
              <Ellipse cx="232" cy="189" rx="9" ry="5.5" fill="#C54227" stroke="#432113" strokeWidth={2.5} />
              <Ellipse cx="274" cy="194" rx="9" ry="5.5" fill="#C54227" stroke="#432113" strokeWidth={2.5} />
              <Ellipse cx="254" cy="187" rx="8" ry="4.5" fill="#F6C445" stroke="#432113" strokeWidth={2.2} />
              <Ellipse cx="308" cy="189" rx="7" ry="4.5" fill="#F6C445" stroke="#432113" strokeWidth={2.2} />
            </G>

            {/* Kawaii Face */}
            <Circle cx="215" cy="264" r="11" fill="#432113" />
            <Circle cx="211" cy="260" r="4" fill="#FFFFFF" />
            <Path
              d="M 304,255 L 286,264 L 304,273"
              fill="none"
              stroke="#432113"
              strokeWidth={6.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M 243,270 Q 256,268 269,270 C 269,286 243,286 243,270 Z"
              fill="#8C2B22"
              stroke="#432113"
              strokeWidth={4.2}
              strokeLinejoin="round"
            />
            <Path d="M 247,278 Q 256,273 265,278 C 262,284 250,284 247,278 Z" fill="#E96E67" />
            <Ellipse cx="197" cy="280" rx="12" ry="7" fill="#E67B6A" opacity={0.85} />
            <Ellipse cx="315" cy="280" rx="12" ry="7" fill="#E67B6A" opacity={0.85} />
          </Svg>

          {/* Subtle Simmering Toque / Lid Bounce */}
          <Animated.View style={[StyleSheet.absoluteFill, lidAnimStyle]} pointerEvents="none">
            <Svg width="100%" height="100%" viewBox="66 36 380 325">
              <G x={170} y={162} rotation={-32}>
                <Path
                  d="M -38,-8 C -50,-10 -53,-26 -40,-33 C -38,-48 -18,-52 -8,-41 C 2,-52 22,-48 24,-33 C 37,-26 34,-10 22,-8 Z"
                  fill="#FFF5DC"
                  stroke="#432113"
                  strokeWidth={5.5}
                  strokeLinejoin="round"
                />
                <Path
                  d="M -34,-12 C -18,-15 6,-15 20,-12"
                  fill="none"
                  stroke="#E6CFA8"
                  strokeWidth={4}
                  strokeLinecap="round"
                />
                <Path
                  d="M -29,-8 L 21,-8 L 17,15 L -25,15 Z"
                  fill="#FFF5DC"
                  stroke="#432113"
                  strokeWidth={5.5}
                  strokeLinejoin="round"
                />
                <Line
                  x1="-27"
                  y1="3"
                  x2="19"
                  y2="3"
                  stroke="#432113"
                  strokeWidth={4.5}
                  strokeLinecap="round"
                />
              </G>
            </Svg>
          </Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  root: {
    zIndex: 10000,
    elevation: 10000,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AnimatedPalayokSplash;
