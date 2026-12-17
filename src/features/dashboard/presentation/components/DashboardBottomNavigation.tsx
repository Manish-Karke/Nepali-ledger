
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLanguage } from '../../../../shared/localization/LanguageProvider';

type NavigationItemProps = {
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  onPress: () => void;
  active?: boolean;
};

const COLORS = {
  primary: '#1455C0',
  inactive: '#64748B',
  background: '#FFFFFF',
};

function NavigationItem({
  label,
  icon,
  onPress,
  active = false,
}: NavigationItemProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.item}
    >
      <MaterialCommunityIcons
        name={icon}
        size={27}
        color={active ? COLORS.primary : COLORS.inactive}
      />
      <Text style={[styles.label, active && styles.activeLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function DashboardBottomNavigation() {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();

  const labels = language === 'ne'
    ? {
        home: 'गृह',
        people: 'व्यक्ति',
        voice: 'बोलेर लेख्नुहोस्',
        history: 'रिपोर्ट',
        settings: 'सेटिङ',
      }
    : {
        home: 'Home',
        people: 'People',
        voice: 'Voice Entry',
        history: 'History',
        settings: 'Settings',
      };

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <NavigationItem
        label={labels.home}
        icon="home-outline"
        active
        onPress={() => router.replace('/')}
      />

      <NavigationItem
        label={labels.people}
        icon="account-group-outline"
        onPress={() => router.push('/people')}
      />

      <View style={styles.voiceItem}>
        <Pressable
          onPress={() => router.push('/voice-transaction')}
          accessibilityRole="button"
          accessibilityLabel={labels.voice}
          style={({ pressed }) => [
            styles.voiceButton,
            pressed && styles.voiceButtonPressed,
          ]}
        >
          <MaterialCommunityIcons
            name="microphone-outline"
            size={34}
            color="#FFFFFF"
          />
        </Pressable>
        <Text style={styles.label}>{labels.voice}</Text>
      </View>

      <NavigationItem
        label={labels.history}
        icon="chart-bar"
        onPress={() => router.push('/transaction-history')}
      />

      <NavigationItem
        label={labels.settings}
        icon="cog-outline"
        onPress={() => router.push('/explore')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 86,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 10,
    paddingHorizontal: 5,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  label: {
    fontSize: 11,
    color: '#334155',
    textAlign: 'center',
  },
  activeLabel: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  voiceItem: {
    flex: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -43,
  },
  voiceButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.primary,
    borderWidth: 5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 9,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
  },
  voiceButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
