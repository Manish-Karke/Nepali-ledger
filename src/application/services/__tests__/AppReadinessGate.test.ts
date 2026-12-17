import {
    AppWritesBlockedError,
    createAppReadinessGate,
} from '../AppReadinessGate';

describe('AppReadinessGate', () => {
    it('starts locked until local data classification completes', () => {
        const gate = createAppReadinessGate();

        expect(gate.getSnapshot()).toEqual({
            phase: 'CHECKING_LOCAL_DATA',
            canWrite: false,
            canSynchronize: false,
        });
        expect(gate.canSynchronize()).toBe(false);
        expect(() => gate.assertCanWrite()).toThrow(AppWritesBlockedError);
    });

    it('keeps writes and synchronization disabled while restore is pending', () => {
        const gate = createAppReadinessGate();

        gate.markRestorePending('DRIVE_LOOKUP_FAILED');

        expect(gate.getSnapshot()).toEqual({
            phase: 'RESTORE_PENDING',
            canWrite: false,
            canSynchronize: false,
            reason: 'DRIVE_LOOKUP_FAILED',
        });
        expect(gate.canSynchronize()).toBe(false);
        expect(() => gate.assertCanWrite()).toThrow(
            'Financial writes are blocked while app readiness is RESTORE_PENDING.',
        );
    });

    it('keeps writes and synchronization disabled while importing a backup', () => {
        const gate = createAppReadinessGate();

        gate.markRestoring();

        expect(gate.getSnapshot()).toEqual({
            phase: 'RESTORING',
            canWrite: false,
            canSynchronize: false,
        });
        expect(gate.canSynchronize()).toBe(false);
        expect(() => gate.assertCanWrite()).toThrow(AppWritesBlockedError);
    });

    const readinessSources = [
        'LOCAL_DATA',
        'BACKUP_RESTORED',
        'NO_REMOTE_BACKUP',
    ] as const;

    readinessSources.forEach((source) => {
        it(`unlocks after successful readiness: ${source}`, () => {
            const gate = createAppReadinessGate();

            gate.markReady(source);

            expect(gate.getSnapshot()).toEqual({
                phase: 'READY',
                canWrite: true,
                canSynchronize: true,
                source,
            });
            expect(gate.canSynchronize()).toBe(true);
            expect(() => gate.assertCanWrite()).not.toThrow();
        });
    });

    it('notifies subscribers when readiness changes and supports unsubscribe', () => {
        const gate = createAppReadinessGate();
        const listener = jest.fn();
        const unsubscribe = gate.subscribe(listener);

        gate.markRestorePending('OFFLINE');
        expect(listener).toHaveBeenCalledTimes(1);

        unsubscribe();
        gate.markReady('NO_REMOTE_BACKUP');
        expect(listener).toHaveBeenCalledTimes(1);
    });
});
