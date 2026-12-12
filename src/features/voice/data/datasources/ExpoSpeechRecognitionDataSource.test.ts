import { ExpoSpeechRecognitionDataSource } from './ExpoSpeechRecognitionDataSource';

jest.mock('expo-speech-recognition', () => {
  const listeners = new Map<string, Set<(event: never) => void>>();
  return {
    ExpoSpeechRecognitionModule: {
      isRecognitionAvailable: jest.fn(() => true),
      supportsOnDeviceRecognition: jest.fn(() => true),
      getSupportedLocales: jest.fn(async () => ({
        installedLocales: ['en-US'],
        locales: ['en-US'],
      })),
      requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
      getSpeechRecognitionServices: jest.fn(() => ['local-provider']),
      getDefaultRecognitionService: jest.fn(() => 'local-provider'),
      addListener: jest.fn(
        (name: string, listener: (event: never) => void) => {
          const registered = listeners.get(name) ?? new Set();
          registered.add(listener);
          listeners.set(name, registered);
          return {
            remove: () => registered.delete(listener),
          };
        },
      ),
      start: jest.fn(() => {
        listeners.get('result')?.forEach((listener) =>
          listener({
            results: [{ transcript: 'yes', confidence: 1 }],
            isFinal: true,
          } as never),
        );
        listeners.get('end')?.forEach((listener) => listener({} as never));
      }),
      stop: jest.fn(),
      abort: jest.fn(),
      __testListeners: listeners,
    },
  };
});

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

const mockRecognitionModule = jest.requireMock(
  'expo-speech-recognition',
).ExpoSpeechRecognitionModule;
const mockListeners = mockRecognitionModule.__testListeners as Map<
  string,
  Set<(event: never) => void>
>;

// describe('ExpoSpeechRecognitionDataSource offline requirements', () => {
//   beforeEach(() => {
//     mockListeners.clear();
//     jest.clearAllMocks();
//     mockRecognitionModule.isRecognitionAvailable.mockReturnValue(true);
//     mockRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(true);
//     mockRecognitionModule.getSupportedLocales.mockResolvedValue({
//       installedLocales: ['en-US'],
//       locales: ['en-US'],
//     });
//   });

//   it('fails closed when on-device recognition is unavailable', async () => {
//     mockRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(false);
//     const source = new ExpoSpeechRecognitionDataSource();

//     await expect(source.start('en-US', jest.fn())).rejects.toThrow(
//       'ON_DEVICE_SPEECH_RECOGNITION_UNAVAILABLE',
//     );
//     expect(mockRecognitionModule.start).not.toHaveBeenCalled();
//   });

//   it('fails closed when the selected language has no installed offline model', async () => {
//     const source = new ExpoSpeechRecognitionDataSource();

//     await expect(source.start('ne-NP', jest.fn())).rejects.toThrow(
//       'OFFLINE_SPEECH_LANGUAGE_UNAVAILABLE',
//     );
//     expect(mockRecognitionModule.start).not.toHaveBeenCalled();
//   });

//   it('requests on-device recognition and offline preference for installed locales', async () => {
//     const source = new ExpoSpeechRecognitionDataSource();

//     await expect(source.start('en-US', jest.fn())).resolves.toMatchObject({
//       transcript: 'yes',
//       isFinal: true,
//     });

//     expect(mockRecognitionModule.start).toHaveBeenCalledWith(
//       expect.objectContaining({
//         lang: 'en-US',
//         requiresOnDeviceRecognition: false,
//         androidIntentOptions: expect.objectContaining({
//         //   EXTRA_PREFER_OFFLINE: true,
//         }),
//       }),
//     );
//   });
// });
describe('ExpoSpeechRecognitionDataSource', () => {
    beforeEach(() => {
        mockListeners.clear();
        jest.clearAllMocks();

        mockRecognitionModule.isRecognitionAvailable.mockReturnValue(true);
        mockRecognitionModule.supportsOnDeviceRecognition.mockReturnValue(false);

        mockRecognitionModule.getSupportedLocales.mockResolvedValue({
            installedLocales: ['en-US'],
            locales: ['en-US'],
        });
    });

    it('allows recognition when online-capable recognition is available', async () => {
        const source = new ExpoSpeechRecognitionDataSource();

        await expect(
            source.start('en-US', jest.fn()),
        ).resolves.toMatchObject({
            transcript: 'yes',
            isFinal: true,
        });

        expect(mockRecognitionModule.start).toHaveBeenCalledWith(
            expect.objectContaining({
                lang: 'en-US',
                requiresOnDeviceRecognition: false,
            }),
        );
    });

    it('allows Nepali recognition without requiring an installed offline model', async () => {
        const source = new ExpoSpeechRecognitionDataSource();

        await expect(
            source.start('ne-NP', jest.fn()),
        ).resolves.toMatchObject({
            transcript: 'yes',
            isFinal: true,
        });

        expect(mockRecognitionModule.start).toHaveBeenCalledWith(
            expect.objectContaining({
                lang: 'ne-NP',
                requiresOnDeviceRecognition: false,
            }),
        );
    });
});