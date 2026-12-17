
import type { ConfigContext, ExpoConfig } from 'expo/config';

const IS_RESTORE_TEST =
    process.env.APP_VARIANT === 'restore-test';

export default ({ config }: ConfigContext): ExpoConfig => ({
    ...config,

    name: IS_RESTORE_TEST
        ? 'Nepali Ledger Restore Test'
        : 'nepali-ledger',

    slug: 'nepali-ledger',

    scheme: IS_RESTORE_TEST
        ? 'nepaliledger-restoretest'
        : 'nepaliledger',

    // SDK 58 defaults Expo Router to server output.
    // This app does not require web server rendering.
    web: {
        ...config.web,
        output: 'single',
    },

    android: {
        ...config.android,

        package: IS_RESTORE_TEST
            ? 'com.anonymous.nepaliledger.restoretest'
            : 'com.anonymous.nepaliledger',

        googleServicesFile: IS_RESTORE_TEST
            ? './google-services.restoretest.json'
            : './google-services.json',
    },
});
