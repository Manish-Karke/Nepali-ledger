import type { SQLiteDatabase } from 'expo-sqlite';

export interface LocalBusinessDataCounts {
    accounts: number;
    ledgerEntries: number;
    moneyAccounts: number;
    incomeEntries: number;
    expenseCategories: number;
    expenses: number;
    moneyTransfers: number;
}

export interface LocalDataInspection {
    ledgerId: string;
    counts: LocalBusinessDataCounts;
    hasUserData: boolean;
}

type CountRow = {
    count: number;
};

/**
 * Inspects persisted business records for one ledger.
 *
 * Infrastructure tables (export_outbox and app_metadata) are deliberately
 * excluded. The migration-created default Cash account is also excluded
 * unless the user has confirmed or otherwise changed its business state.
 */
export class SqliteLocalDataInspector {
    constructor(private readonly database: SQLiteDatabase) { }

    async inspect(ledgerId: string): Promise<LocalDataInspection> {

        if (ledgerId.trim().length === 0) {
            throw new Error('LEDGER_ID_REQUIRED');
        }

        const [
            accounts,
            ledgerEntries,
            moneyAccounts,
            incomeEntries,
            expenseCategories,
            expenses,
            moneyTransfers,
        ] = await Promise.all([

            this.count(
                'SELECT COUNT(*) AS count FROM accounts WHERE ledger_id = ?',
                ledgerId,
            ),


            // Include soft-deleted and corrected entries. They are still
            // part of the user's financial history and must be preserved.
            this.count(
                'SELECT COUNT(*) AS count FROM ledger_entries WHERE ledger_id = ?',
                ledgerId,
            ),
            // V7 creates exactly this unconfirmed baseline Cash account.
            // It is not evidence that the user has started using the app.
            this.count(
                `SELECT COUNT(*) AS count
                 FROM money_accounts
                 WHERE ledger_id = ?
                   AND NOT (
                       id = ?
                       AND name = 'Cash'
                       AND opening_balance_paisa = 0
                       AND opening_balance_confirmed = 0
                       AND is_archived = 0
                   )`,
                ledgerId,
                `default-cash-${ledgerId}`,
            ),
            this.count(
                'SELECT COUNT(*) AS count FROM income_entries WHERE ledger_id = ?',
                ledgerId,
            ),
            this.count(
                'SELECT COUNT(*) AS count FROM expense_categories WHERE ledger_id = ?',
                ledgerId,
            ),
            this.count(
                'SELECT COUNT(*) AS count FROM expenses WHERE ledger_id = ?',
                ledgerId,
            ),
            this.count(
                'SELECT COUNT(*) AS count FROM money_transfers WHERE ledger_id = ?',
                ledgerId,
            ),
        ]);

        const counts: LocalBusinessDataCounts = {
            accounts,
            ledgerEntries,
            moneyAccounts,
            incomeEntries,
            expenseCategories,
            expenses,
            moneyTransfers,
        };

        // Temporary diagnostic
        const hasUserData = Object.values(counts).some(
            (count) => count > 0,
        );
        console.log('[APP][LOCAL_DATA_INSPECTION]', {
            ledgerId,
            counts,
            hasUserData,
        });

        return {
            ledgerId,
            counts,
            hasUserData: Object.values(counts).some((count) => count > 0),
        };
    }

    private async count(
        sql: string,
        ...parameters: (string | number | null)[]
    ): Promise<number> {
        const row = await this.database.getFirstAsync<CountRow>(
            sql,
            ...parameters,
        );

        if (!row || !Number.isSafeInteger(row.count) || row.count < 0) {
            throw new Error('LOCAL_DATA_INSPECTION_FAILED');
        }

        return row.count;
    }
}
