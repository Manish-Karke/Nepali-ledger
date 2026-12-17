
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OutstandingPersonItem } from './OutstandingPersonItem';
import { OutstandingPerson } from '@/application/services/calculateOutstandingByPerson';

type Props = {
    people: OutstandingPerson[];
    language: 'ne' | 'en';
    onPersonPress: (id: string) => void;
    onViewAll: () => void;
};

export function OutstandingPeopleList({
    people,
    language,
    onPersonPress,
    onViewAll,
}: Props) {
    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>
                    {language === 'ne' ? 'ग्राहक खाताहरू' : 'Customer Accounts'}
                </Text>

                <Pressable onPress={onViewAll}>
                    <Text style={styles.link}>
                        {language === 'ne' ? 'सबै हेर्नुहोस् →' : 'View all →'}
                    </Text>
                </Pressable>
            </View>

            {people.length === 0 ? (
                <View style={styles.empty}>
                    <Text style={styles.emptyText}>
                        {language === 'ne'
                            ? 'कुनै बाँकी कारोबार छैन'
                            : 'No outstanding balances'}
                    </Text>
                </View>
            ) : (
                people.slice(0, 5).map((person) => (
                    <OutstandingPersonItem
                        key={person.personId}
                        person={person}
                        language={language}
                        onPress={onPersonPress}
                    />
                ))
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginTop: 26,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    title: {
        fontSize: 19,
        fontWeight: '800',
        color: '#0F172A',
    },
    link: {
        color: '#2563EB',
        fontWeight: '700',
        fontSize: 13,
    },
    empty: {
        padding: 24,
        borderRadius: 14,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
    },
    emptyText: {
        color: '#64748B',
    },
});
