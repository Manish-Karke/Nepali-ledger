import React from 'react';
import { Tabs, router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLanguage } from '../../shared/localization/LanguageProvider';
import { AppHeader } from '@/shared/presentation/components/AppHeader';

type TabName = 'index' | 'people' | 'transaction-history' | 'settings';

const TAB_CONFIG: Record<
    TabName,
    {
        labelEn: string;
        labelNe: string;
        icon: keyof typeof MaterialCommunityIcons.glyphMap;
    }
> = {
    index: {
        labelEn: 'Home',
        labelNe: 'गृह',
        icon: 'home-outline',
    },
    people: {
        labelEn: 'People',
        labelNe: 'व्यक्ति',
        icon: 'account-group-outline',
    },
    'transaction-history': {
        labelEn: 'History',
        labelNe: 'रिपोर्ट',
        icon: 'chart-bar',
    },
    settings: {
        labelEn: 'Settings',
        labelNe: 'सेटिङ',
        icon: 'cog-outline',
    },
};
type CustomTabBarProps = {
    state: {
        index: number;
        routes: Array<{
            key: string;
            name: string;
        }>;
    };
    emitter: {
        emit: (event: {
            type: 'tabPress';
            target: string;
            canPreventDefault: true;
        }) => {
            defaultPrevented?: boolean;
        };
    };
    navigateToTab: (routeKey: string) => void;
};
function CustomTabBar({
    state,
    emitter,
    navigateToTab,
}: CustomTabBarProps) {
    const insets = useSafeAreaInsets();
    const { language } = useLanguage();

    const voiceLabel =
        language === 'ne' ? 'बोलेर लेख्नुहोस्' : 'Voice Entry';

    return (
        <View
            style={[
                styles.tabBar,
                { paddingBottom: Math.max(insets.bottom, 8) },
            ]}
        >
            {state.routes.map((route, index) => {
                const routeName = route.name as TabName;
                const config = TAB_CONFIG[routeName];

                if (!config) return null;

                const isFocused = state.index === index;
                const label =
                    language === 'ne' ? config.labelNe : config.labelEn;

                const onPress = () => {
                    const event = emitter.emit({
                        type: 'tabPress',
                        target: route.key,
                        canPreventDefault: true,
                    });

                    if (!isFocused && !event.defaultPrevented) {
                        navigateToTab(route.key);
                    }
                };

                return (
                    <React.Fragment key={route.key}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ selected: isFocused }}
                            accessibilityLabel={label}
                            onPress={onPress}
                            style={styles.tabItem}
                        >
                            <MaterialCommunityIcons
                                name={config.icon}
                                size={27}
                                color={isFocused ? '#1455C0' : '#64748B'}
                            />

                            <Text
                                style={[
                                    styles.tabLabel,
                                    isFocused && styles.activeTabLabel,
                                ]}
                            >
                                {label}
                            </Text>
                        </Pressable>

                        {index === 1 && (
                            <View style={styles.voiceTabItem}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={voiceLabel}
                                    onPress={() =>
                                        router.push('/voice-transaction')
                                    }
                                    style={({ pressed }) => [
                                        styles.voiceButton,
                                        pressed && styles.voiceButtonPressed,
                                    ]}
                                >
                                    <MaterialCommunityIcons
                                        name="microphone-outline"
                                        size={35}
                                        color="#FFFFFF"
                                    />
                                </Pressable>

                                <Text style={styles.voiceLabel}>
                                    {voiceLabel}
                                </Text>
                            </View>
                        )}
                    </React.Fragment>
                );
            })}
        </View>
    );
}

export default function TabLayout() {
    return (
        <Tabs
    tabBar={(props) => <CustomTabBar {...props} />}
    screenOptions={{
        headerShown: true,
        header: () => <AppHeader />,
        tabBarHideOnKeyboard: true,
    }}
>
            <Tabs.Screen name="index" options={{ title: 'Home' }} />
            <Tabs.Screen name="people" options={{ title: 'People' }} />
            <Tabs.Screen
                name="transaction-history"
                options={{ title: 'History' }}
            />
            <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        </Tabs>
    );
}

const styles = StyleSheet.create({
    tabBar: {
        minHeight: 82,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        paddingTop: 9,
        paddingHorizontal: 4,
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
    },
    tabLabel: {
        fontSize: 11,
        color: '#334155',
        textAlign: 'center',
    },
    activeTabLabel: {
        color: '#1455C0',
        fontWeight: '700',
    },
    voiceTabItem: {
        flex: 1.25,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: -43,
    },
    voiceButton: {
        width: 78,
        height: 78,
        borderRadius: 39,
        backgroundColor: '#1455C0',
        borderWidth: 5,
        borderColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 9,
        shadowColor: '#1455C0',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.28,
        shadowRadius: 8,
    },
    voiceButtonPressed: {
        opacity: 0.85,
        transform: [{ scale: 0.96 }],
    },
    voiceLabel: {
        fontSize: 11,
        color: '#334155',
        textAlign: 'center',
        marginTop: 3,
    },
});
