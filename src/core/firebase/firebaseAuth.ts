
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
    getAuth,
    initializeAuth,
    type Auth,
} from 'firebase/auth';

// Firebase's React Native entry point exports this function.
// The TypeScript declarations resolved by this project currently
// do not expose that conditional React Native export.
// @ts-expect-error - React Native conditional export declaration mismatch.
import { getReactNativePersistence } from 'firebase/auth';

import { getFirebaseApp } from './firebaseApp';

let firebaseAuth: Auth | null = null;

export function getFirebaseAuth(): Auth {
    if (firebaseAuth) {
        return firebaseAuth;
    }

    const app = getFirebaseApp();

    try {
        firebaseAuth = initializeAuth(app, {
            persistence: getReactNativePersistence(AsyncStorage),
        });
    } catch (error) {
        const errorCode = (error as { code?: string }).code;

        if (errorCode !== 'auth/already-initialized') {
            throw error;
        }

        // Reuse an Auth instance initialized previously with persistence.
        firebaseAuth = getAuth(app);
    }

    return firebaseAuth;
}
