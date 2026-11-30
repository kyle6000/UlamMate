import React, { useEffect, useState } from 'react';
import { Animated, Easing, View, ViewStyle } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  Path,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

const AnimatedG = Animated.createAnimatedComponent(G);

export interface UlamMateAnimatedIconProps {
  /** Width (and proportional height) of the rendered icon */
  size?: number;
  /** 'full' includes the "UlamMate" wordmark; 'mascot' renders just the palayok */
  variant?: 'full' | 'mascot';
  style?: ViewStyle;
}

export const UlamMateAnimatedIcon: React.FC<UlamMateAnimatedIconProps> = ({
  size = 240,
  variant = 'full',
  style,
}) => {
  const [bobAnim] = useState(() => new Animated.Value(0));
  const [steamAnim] = useState(() => new Animated.Value(0));
  const [sparkleAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(bobAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );

    const steamLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(steamAnim, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(steamAnim, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );

    const sparkleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(sparkleAnim, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ])
    );

    bobLoop.start();
    steamLoop.start();
    sparkleLoop.start();

    return () => {
      bobLoop.stop();
      steamLoop.stop();
      sparkleLoop.stop();
    };
  }, [bobAnim, steamAnim, sparkleAnim]);

  const potTranslateY = bobAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });

  const hatRotate = bobAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 5],
  });

  const ladleRotate = bobAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 5],
  });

  const steamTranslateY = steamAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });

  const heartTranslateY = steamAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });

  const sparkleOpacity = sparkleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.4],
  });

  const isFull = variant === 'full';
  const viewBox = isFull ? '-12 0 536 490' : '66 36 380 325';
  const height = isFull ? size * (490 / 536) : size * (325 / 380);

  return (
    <View style={[{ width: size, height, flexShrink: 0, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Svg width="100%" height="100%" viewBox={viewBox}>
        <Defs>
          <ClipPath id="stewClip">
            <Ellipse cx="256" cy="191" rx="79" ry="12" />
          </ClipPath>
        </Defs>

        {/* Rising Steam & Upper Accents */}
        <AnimatedG translateY={steamTranslateY}>
          <Path
            d="M 241,182 C 238,158 214,138 218,106 C 222,74 252,52 276,66 C 296,78 294,104 276,108 C 264,111 258,100 266,92 C 272,86 266,76 254,82 C 238,90 240,118 250,144 C 255,158 256,170 255,182 Z"
            fill="#FCE8C8"
            stroke="#E2B07E"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <Path
            d="M 285,182 C 286,162 296,142 312,130 C 326,120 340,128 336,142 C 333,152 321,152 321,143 C 321,138 315,138 309,145 C 300,155 297,169 296,182 Z"
            fill="#FCE8C8"
            stroke="#E2B07E"
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
        </AnimatedG>

        {/* Floating Heart & Sparkles */}
        <G x={313} y={78} rotation={14}>
          <AnimatedG translateY={heartTranslateY}>
            <Path
              d="M 0,4 C -6,-2 -13,2 -10,9 C -7,14 0,18 0,18 C 0,18 7,14 10,9 C 13,2 6,-2 0,4 Z"
              fill="#FFF5E1"
              stroke="#E2B07E"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </AnimatedG>
        </G>

        <AnimatedG opacity={sparkleOpacity}>
          <Circle cx="206" cy="85" r="4" fill="#FFF5E1" stroke="#E2B07E" strokeWidth={1.5} />
          <Path
            d="M 223,142 L 225.8,148.2 L 232,151 L 225.8,153.8 L 223,160 L 220.2,153.8 L 214,151 L 220.2,148.2 Z"
            fill="#FFF5E1"
            stroke="#E2B07E"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <Path
            d="M 309,94.5 L 311.3,99.7 L 316.5,102 L 311.3,104.3 L 309,109.5 L 306.7,104.3 L 301.5,102 L 306.7,99.7 Z"
            fill="#FFF5E1"
            stroke="#E2B07E"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <Circle cx="337" cy="94" r="3.2" fill="#FFF5E1" stroke="#E2B07E" strokeWidth={1.4} />
        </AnimatedG>

        {/* Animated Palayok Mascot */}
        <AnimatedG translateY={potTranslateY}>
          {/* Chef's Toque */}
          <G x={170} y={162} rotation={-32}>
            <AnimatedG rotation={hatRotate}>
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
              <Line x1="-27" y1="3" x2="19" y2="3" stroke="#432113" strokeWidth={4.5} strokeLinecap="round" />
            </AnimatedG>
          </G>

          {/* Silver Ladle */}
          <G x={316} y={194} rotation={34}>
            <AnimatedG rotation={ladleRotate}>
              <Rect x="-8" y="-92" width="16" height="106" rx="8" fill="#D6D9DE" stroke="#432113" strokeWidth={5.5} />
              <Line x1="-2.5" y1="-82" x2="-2.5" y2="-16" stroke="#FFFFFF" strokeWidth={3.5} strokeLinecap="round" />
            </AnimatedG>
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
          <Path d="M 163,203 C 144,246 153,330 256,334 C 359,330 368,246 349,203 Z" fill="#C9643B" />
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
          <Ellipse cx="256" cy="192" rx="96" ry="20" fill="#C9643B" stroke="#432113" strokeWidth={6.5} />
          <Ellipse cx="256" cy="191" rx="79" ry="12" fill="#E67822" stroke="#432113" strokeWidth={4.5} />

          <G clipPath="url(#stewClip)">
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
        </AnimatedG>

        {/* Optional "UlamMate" Wordmark */}
        {isFull && (
          <G>
            <AnimatedG opacity={sparkleOpacity}>
              <Path
                d="M 424,329 L 428.5,339.5 L 439,344 L 428.5,348.5 L 424,359 L 419.5,348.5 L 409,344 L 419.5,339.5 Z"
                fill="#D99B38"
                stroke="#432113"
                strokeWidth={3}
                strokeLinejoin="round"
              />
              <Path
                d="M 452,357 L 454.8,363.2 L 461,366 L 454.8,368.8 L 452,375 L 449.2,368.8 L 443,366 L 449.2,363.2 Z"
                fill="#D99B38"
                stroke="#432113"
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
            </AnimatedG>

            {/* Stroke/outline layer — split at center so Ulam & Mate never clip or drift on Android/iOS */}
            <SvgText
              x="252"
              y="430"
              textAnchor="end"
              fontSize="70"
              fontWeight="900"
              fill="none"
              stroke="#432113"
              strokeWidth={16}
              strokeLinejoin="round"
            >
              Ulam
            </SvgText>
            <SvgText
              x="254"
              y="430"
              textAnchor="start"
              fontSize="70"
              fontWeight="900"
              fill="none"
              stroke="#432113"
              strokeWidth={16}
              strokeLinejoin="round"
            >
              Mate
            </SvgText>
            {/* Colored fill layer — exact same coordinates for pixel-perfect alignment */}
            <SvgText
              x="252"
              y="430"
              textAnchor="end"
              fontSize="70"
              fontWeight="900"
              fill="#F7E1B5"
              stroke="none"
            >
              Ulam
            </SvgText>
            <SvgText
              x="254"
              y="430"
              textAnchor="start"
              fontSize="70"
              fontWeight="900"
              fill="#7CA843"
              stroke="none"
            >
              Mate
            </SvgText>

            <AnimatedG opacity={sparkleOpacity}>
              <Path
                d="M 336,447.5 L 338.6,453.4 L 344.5,456 L 338.6,458.6 L 336,464.5 L 333.4,458.6 L 327.5,456 L 333.4,453.4 Z"
                fill="#B88735"
                stroke="#432113"
                strokeWidth={2.2}
                strokeLinejoin="round"
              />
              <Circle cx="363" cy="454" r="4.2" fill="#F7E1B5" stroke="#432113" strokeWidth={2} />
              <Path
                d="M 393,448 L 396.8,457.2 L 406,461 L 396.8,464.8 L 393,474 L 389.2,464.8 L 380,461 L 389.2,457.2 Z"
                fill="#8F9E3E"
                stroke="#432113"
                strokeWidth={2.6}
                strokeLinejoin="round"
              />
              <Path
                d="M 418,442.5 L 420.6,448.4 L 426.5,451 L 420.6,453.6 L 418,459.5 L 415.4,453.6 L 409.5,451 L 415.4,448.4 Z"
                fill="#7CA843"
                stroke="#432113"
                strokeWidth={2.2}
                strokeLinejoin="round"
              />
            </AnimatedG>
          </G>
        )}
      </Svg>
    </View>
  );
};

export default UlamMateAnimatedIcon;
