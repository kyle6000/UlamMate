import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useAudioPlayer } from 'expo-audio';
import { Colors } from '../constants/theme';

const tickSoundSource = require('../../assets/sounds/tick.wav');
const alarmSoundSource = require('../../assets/sounds/alarm.wav');

interface StepTimerProps {
  initialSeconds: number;
  stepNumber: number;
  onTimerComplete?: (stepNumber: number) => void;
  onRunningChange?: (running: boolean) => void;
}

export const StepTimer: React.FC<StepTimerProps> = ({
  initialSeconds,
  stepNumber,
  onTimerComplete,
  onRunningChange,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const timerRef = useRef<any>(null);

  const tickPlayer = useAudioPlayer(tickSoundSource);
  const alarmPlayer = useAudioPlayer(alarmSoundSource);

  const playSound = (player: ReturnType<typeof useAudioPlayer>) => {
    try {
      player.seekTo(0);
      player.play();
    } catch (e) {
      // ignore audio playback errors on unsupported environments
    }
  };

  useEffect(() => {
    setSecondsLeft(initialSeconds);
    setIsRunning(false);
    setIsCompleted(false);
    onRunningChange?.(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
  }, [initialSeconds, stepNumber]);

  useEffect(() => {
    onRunningChange?.(isRunning);
  }, [isRunning, onRunningChange]);

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsRunning(false);
            setIsCompleted(true);
            playSound(alarmPlayer);
            if (Platform.OS !== 'web') {
              try {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch (e) {
                // ignore
              }
            }
            onTimerComplete?.(stepNumber);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isRunning, stepNumber, onTimerComplete]);

  const toggleTimer = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (e) {
        // ignore
      }
    }
    if (isCompleted) {
      setSecondsLeft(initialSeconds);
      setIsCompleted(false);
      setIsRunning(true);
      playSound(tickPlayer);
    } else {
      const nextRunning = !isRunning;
      if (nextRunning) {
        playSound(tickPlayer);
      }
      setIsRunning(nextRunning);
    }
  };

  const resetTimer = () => {
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch (e) {
        // ignore
      }
    }
    setIsRunning(false);
    setIsCompleted(false);
    setSecondsLeft(initialSeconds);
  };

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercent = Math.max(0, Math.min(100, (secondsLeft / initialSeconds) * 100));

  return (
    <View
      style={[
        styles.container,
        isRunning && styles.containerRunning,
        isCompleted && styles.containerCompleted,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.timerBadge}>
          <Ionicons
            name={isCompleted ? 'checkmark-circle' : 'timer-outline'}
            size={18}
            color={
              isCompleted
                ? Colors.accentGreenDark
                : isRunning
                ? Colors.primaryDark
                : Colors.tagTime
            }
          />
          <Text
            style={[
              styles.timerBadgeText,
              {
                color: isCompleted
                  ? Colors.accentGreenDark
                  : isRunning
                  ? Colors.primaryDark
                  : Colors.tagTime,
              },
            ]}
          >
            {isCompleted ? 'Time is up!' : isRunning ? 'Timer running' : 'Step Timer'}
          </Text>
        </View>

        <Text
          style={[
            styles.timeDisplay,
            isCompleted && styles.timeDisplayCompleted,
            isRunning && styles.timeDisplayRunning,
          ]}
        >
          {formatTime(secondsLeft)}
        </Text>
      </View>

      {/* Progress bar line */}
      <View style={styles.progressBarTrack}>
        <View
          style={[
            styles.progressBarFill,
            {
              width: `${progressPercent}%`,
              backgroundColor: isCompleted
                ? Colors.accentGreenDark
                : isRunning
                ? Colors.primary
                : Colors.tagTime,
            },
          ]}
        />
      </View>

      {/* Controls */}
      <View style={styles.controlsRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={toggleTimer}
          style={[
            styles.mainControlBtn,
            isRunning && styles.pauseBtn,
            isCompleted && styles.restartBtn,
          ]}
        >
          <Ionicons
            name={isCompleted ? 'refresh' : isRunning ? 'pause' : 'play'}
            size={16}
            color={Colors.white}
          />
          <Text style={styles.mainControlBtnText}>
            {isCompleted ? 'Repeat' : isRunning ? 'Pause' : 'Start Timer'}
          </Text>
        </TouchableOpacity>

        {(isRunning || secondsLeft < initialSeconds) && (
          <TouchableOpacity onPress={resetTimer} style={styles.resetBtn}>
            <Ionicons name="refresh-outline" size={16} color={Colors.textSecondary} />
            <Text style={styles.resetBtnText}>Reset</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F0F4F8',
    borderRadius: 14,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#D9E2EC',
  },
  containerRunning: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primarySoftBorder,
  },
  containerCompleted: {
    backgroundColor: Colors.accentGreenLight,
    borderColor: '#C3E0C9',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timerBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  timeDisplay: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: Colors.textCharcoal,
  },
  timeDisplayRunning: {
    color: Colors.primaryDark,
  },
  timeDisplayCompleted: {
    color: Colors.accentGreenDark,
  },
  progressBarTrack: {
    height: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mainControlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.tagTime,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  pauseBtn: {
    backgroundColor: Colors.primary,
  },
  restartBtn: {
    backgroundColor: Colors.accentGreenDark,
  },
  mainControlBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.white,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
});
