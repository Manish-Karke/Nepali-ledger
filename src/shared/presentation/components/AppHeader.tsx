
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useState } from 'react';
import {
    Image,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { useAuth } from '@/features/auth/presentation/providers/AuthProvider';
import { useLanguage } from '../../localization/LanguageProvider';

export function AppHeader() {
    const pathname = usePathname();
    const { language } = useLanguage();
    const { user, signIn, logOut, isLoading } = useAuth();

    const [menuVisible, setMenuVisible] = useState(false);

    const isNepali = language === 'ne';

    const titles: Record<string, { en: string; ne: string }> = {
        '/': { en: 'Dashboard', ne: 'ड्यासबोर्ड' },
        '/people': { en: 'People', ne: 'व्यक्तिहरू' },
        '/transaction-history': { en: 'History', ne: 'इतिहास' },
        '/settings': { en: 'Settings', ne: 'सेटिङ' },
    };

    const title = titles[pathname] ?? {
        en: 'Dashboard',
        ne: 'ड्यासबोर्ड',
    };

    const handleSwitchAccount = async () => {
        setMenuVisible(false);
        await signIn();
    };

    const handleSignOut = async () => {
        setMenuVisible(false);
        await logOut();
    };

    return (
        <>
            <View style={styles.container}>
                <Text style={styles.title}>
                    {isNepali ? title.ne : title.en}
                </Text>

                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                        isNepali
                            ? 'प्रोफाइल खोल्नुहोस्'
                            : 'Open profile menu'
                    }
                    onPress={() => setMenuVisible(true)}
                    style={styles.avatar}
                >
                    {user?.photoURL ? (
                        <Image
                            source={{ uri: user.photoURL }}
                            style={styles.avatarImage}
                        />
                    ) : (
                        <MaterialCommunityIcons
                            name="account-outline"
                            size={25}
                            color="#2563EB"
                        />
                    )}
                </Pressable>
            </View>

            <Modal
                visible={menuVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setMenuVisible(false)}
            >
                <Pressable
                    style={styles.overlay}
                    onPress={() => setMenuVisible(false)}
                >
                    <Pressable
                        style={styles.menu}
                        onPress={(event) => event.stopPropagation()}
                    >
                        <View style={styles.profile}>
                            <Text style={styles.profileName}>
                                {user?.displayName ?? 'User'}
                            </Text>

                            {!!user?.email && (
                                <Text style={styles.profileEmail}>
                                    {user.email}
                                </Text>
                            )}
                        </View>

                        <View style={styles.separator} />

                        <Pressable
                            style={styles.menuItem}
                            onPress={handleSwitchAccount}
                            disabled={isLoading}
                        >
                            <MaterialCommunityIcons
                                name="account-switch-outline"
                                size={22}
                                color="#334155"
                            />

                            <Text style={styles.menuText}>
                                {isNepali
                                    ? 'अर्को खाताबाट लगइन'
                                    : 'Switch account'}
                            </Text>
                        </Pressable>

                        <Pressable
                            style={styles.menuItem}
                            onPress={handleSignOut}
                            disabled={isLoading}
                        >
                            <MaterialCommunityIcons
                                name="logout"
                                size={22}
                                color="#DC2626"
                            />

                            <Text style={styles.logoutText}>
                                {isNepali ? 'साइन आउट' : 'Sign out'}
                            </Text>
                        </Pressable>
                    </Pressable>
                </Pressable>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        minHeight: 58,
        paddingHorizontal: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderBottomColor: '#E2E8F0',
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        color: '#0F172A',
    },
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#EFF6FF',
        borderWidth: 1,
        borderColor: '#BFDBFE',
        overflow: 'hidden',
    },
    avatarImage: {
        width: '100%',
        height: '100%',
        borderRadius: 20,
    },
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.25)',
        alignItems: 'flex-end',
        paddingTop: 65,
        paddingRight: 16,
    },
    menu: {
        width: 255,
        padding: 12,
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        elevation: 8,
        shadowColor: '#000000',
        shadowOpacity: 0.12,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
    },
    profile: {
        padding: 10,
    },
    profileName: {
        fontSize: 15,
        fontWeight: '700',
        color: '#0F172A',
    },
    profileEmail: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 4,
    },
    separator: {
        height: 1,
        backgroundColor: '#E2E8F0',
        marginVertical: 6,
    },
    menuItem: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 10,
    },
    menuText: {
        color: '#334155',
        fontSize: 14,
        fontWeight: '600',
    },
    logoutText: {
        color: '#DC2626',
        fontSize: 14,
        fontWeight: '600',
    },
});
