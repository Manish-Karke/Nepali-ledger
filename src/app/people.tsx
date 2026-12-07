
import { useCallback, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { useAppDependencies } from '@/di/AppDependenciesProvider';
import { useLanguage } from '@/shared/localization/LanguageProvider';

import type { Account } from '@/features/ledger/domain/entities/Account';

type EditingValues = {
    accountId: string;
    name: string;
    phoneNumber: string;
};

export default function PeopleScreen() {
    const { getAccounts, updateAccount } = useAppDependencies();
    const { t } = useLanguage();

    const [accounts, setAccounts] = useState<Account[]>([]);
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState<EditingValues | null>(null);

    const [isLoading, setIsLoading] = useState(true);
    const [savingId, setSavingId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadAccounts = useCallback(async () => {
        const result = await getAccounts();
        setAccounts(result);
    }, [getAccounts]);

    useFocusEffect(
        useCallback(() => {
            let active = true;

            async function load() {
                setIsLoading(true);
                setError(null);

                try {
                    const result = await getAccounts();

                    if (active) {
                        setAccounts(result);
                    }
                } catch (cause) {
                    console.error('Loading people failed:', cause);

                    if (active) {
                        setError(t('personLoadFailed'));
                    }
                } finally {
                    if (active) {
                        setIsLoading(false);
                    }
                }
            }

            void load();

            return () => {
                active = false;
            };
        }, [getAccounts, t]),
    );

    const filteredAccounts = useMemo(() => {
        const query = search.trim().toLocaleLowerCase();

        if (!query) return accounts;

        return accounts.filter((account) => {
            const nameMatches = account.name
                .toLocaleLowerCase()
                .includes(query);

            const phoneMatches = (account.phoneNumber ?? '')
                .toLocaleLowerCase()
                .includes(query);

            return nameMatches || phoneMatches;
        });
    }, [accounts, search]);

    const handleStartEditing = (account: Account) => {
        setError(null);

        setEditing({
            accountId: account.id,
            name: account.name,
            phoneNumber: account.phoneNumber ?? '',
        });
    };

    const handleCancelEditing = () => {
        setEditing(null);
        setError(null);
    };

    const handleSave = async () => {
        if (!editing) return;

        if (!editing.name.trim()) {
            setError(t('invalidPersonName'));
            return;
        }

        try {
            setSavingId(editing.accountId);
            setError(null);

            const result = await updateAccount({
                accountId: editing.accountId,
                name: editing.name,
                phoneNumber: editing.phoneNumber.trim() || null,
            });

            if (!result.success) {
                setError(
                    result.error === 'INVALID_NAME'
                        ? t('invalidPersonName')
                        : t('personUpdateFailed'),
                );
                return;
            }

            await loadAccounts();
            setEditing(null);
        } catch (cause) {
            console.error('Updating person failed:', cause);
            setError(t('personUpdateFailed'));
        } finally {
            setSavingId(null);
        }
    };

    return (
        <ScrollView
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
        >
            <Pressable onPress={() => router.back()}>
                <Text style={styles.back}>← {t('back')}</Text>
            </Pressable>

            <View style={styles.header}>
                <Text style={styles.title}>{t('peopleTitle')}</Text>

                <Pressable
                    style={styles.addButton}
                    onPress={() => router.push('/add-person')}
                >
                    <Text style={styles.addButtonText}>+ {t('addPerson')}</Text>
                </Pressable>
            </View>

            <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={t('searchPeople')}
                style={styles.searchInput}
                autoCapitalize="none"
                clearButtonMode="while-editing"
            />

            {error && <Text style={styles.error}>{error}</Text>}

            {isLoading ? (
                <ActivityIndicator size="large" style={styles.loader} />
            ) : filteredAccounts.length === 0 ? (
                <View style={styles.empty}>
                    <Text>
                        {search.trim()
                            ? t('noSearchResults')
                            : t('noPeople')}
                    </Text>
                </View>
            ) : (
                filteredAccounts.map((account) => {
                    const isEditing = editing?.accountId === account.id;
                    const isSaving = savingId === account.id;

                    return (
                        <View key={account.id} style={styles.personCard}>
                            {isEditing && editing ? (
                                <>
                                    <Text style={styles.editTitle}>
                                        {t('editPerson')}
                                    </Text>

                                    <TextInput
                                        value={editing.name}
                                        onChangeText={(name) =>
                                            setEditing((current) =>
                                                current ? { ...current, name } : current,
                                            )
                                        }
                                        placeholder={t('personNamePlaceholder')}
                                        style={styles.input}
                                        editable={!isSaving}
                                    />

                                    <TextInput
                                        value={editing.phoneNumber}
                                        onChangeText={(phoneNumber) =>
                                            setEditing((current) =>
                                                current ? { ...current, phoneNumber } : current,
                                            )
                                        }
                                        placeholder={t('phoneNumberPlaceholder')}
                                        keyboardType="phone-pad"
                                        style={styles.input}
                                        editable={!isSaving}
                                    />

                                    <View style={styles.actions}>
                                        <Pressable
                                            onPress={handleCancelEditing}
                                            disabled={isSaving}
                                            style={styles.cancelButton}
                                        >
                                            <Text>{t('cancel')}</Text>
                                        </Pressable>

                                        <Pressable
                                            onPress={handleSave}
                                            disabled={isSaving}
                                            style={[
                                                styles.saveButton,
                                                isSaving && styles.disabled,
                                            ]}
                                        >
                                            <Text style={styles.saveButtonText}>
                                                {isSaving
                                                    ? t('saving')
                                                    : t('saveChanges')}
                                            </Text>
                                        </Pressable>
                                    </View>
                                </>
                            ) : (

                                <View style={styles.personRow}>
                                    <Pressable
                                        style={styles.personDetails}
                                        onPress={() => router.push(`/people/${account.id}`)}
                                    >
                                        <Text style={styles.personName}>
                                            {account.name}
                                        </Text>

                                        <Text style={styles.phoneNumber}>
                                            {account.phoneNumber || t('noPhoneNumber')}
                                        </Text>
                                    </Pressable>

                                    <View style={styles.personActions}>
                                        <Pressable
                                            onPress={() => router.push(`/people/${account.id}`)}
                                            style={styles.viewButton}
                                        >
                                            <Text style={styles.viewButtonText}>
                                                View Details
                                            </Text>
                                        </Pressable>

                                        <Pressable
                                            onPress={() => handleStartEditing(account)}
                                            style={styles.editButton}
                                        >
                                            <Text style={styles.editButtonText}>
                                                {t('editPerson')}
                                            </Text>
                                        </Pressable>
                                    </View>
                                </View>

                            )}
                        </View>
                    );
                })
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        backgroundColor: '#F8FAFC',
        padding: 20,
        paddingTop: 55,
    },
    back: {
        color: '#2563EB',
        marginBottom: 20,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    title: {
        fontSize: 25,
        fontWeight: '700',
    },
    addButton: {
        backgroundColor: '#2563EB',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 9,
    },
    addButtonText: {
        color: '#FFFFFF',
        fontWeight: '600',
    },
    searchInput: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 10,
        padding: 14,
        fontSize: 15,
        marginBottom: 16,
    },
    personCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 15,
        marginBottom: 10,
    },
    personRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    personDetails: {
        flex: 1,
        gap: 5,
    },
    personName: {
        fontSize: 16,
        fontWeight: '600',
    },
    phoneNumber: {
        color: '#64748B',
        fontSize: 13,
    },
    editButton: {
        borderWidth: 1,
        borderColor: '#2563EB',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
    },
    editButtonText: {
        color: '#2563EB',
        fontWeight: '600',
    },
    editTitle: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 12,
    },
    personActions: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 8,
},

viewButton: {
  backgroundColor: '#2563EB',
  paddingHorizontal: 12,
  paddingVertical: 9,
  borderRadius: 8,
},

viewButtonText: {
  color: '#FFFFFF',
  fontWeight: '600',
},
    input: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 9,
        padding: 12,
        marginBottom: 10,
    },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 10,
        marginTop: 5,
    },
    cancelButton: {
        padding: 12,
    },
    saveButton: {
        backgroundColor: '#2563EB',
        borderRadius: 8,
        padding: 12,
    },
    saveButtonText: {
        color: '#FFFFFF',
        fontWeight: '600',
    },
    disabled: {
        opacity: 0.5,
    },
    loader: {
        marginTop: 30,
    },
    empty: {
        padding: 25,
        alignItems: 'center',
    },
    error: {
        color: '#DC2626',
        marginBottom: 12,
    },
});
