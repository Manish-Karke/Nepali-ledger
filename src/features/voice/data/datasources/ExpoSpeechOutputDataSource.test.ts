import { ExpoSpeechOutputDataSource } from './ExpoSpeechOutputDataSource';

jest.mock('expo-speech', () => ({
  getAvailableVoicesAsync: jest.fn(),
  speak: jest.fn(),
  stop: jest.fn(async () => undefined),
}));

const mockSpeech = jest.requireMock('expo-speech');

describe('ExpoSpeechOutputDataSource', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fails gracefully when the selected language has no device voice', async () => {
    mockSpeech.getAvailableVoicesAsync.mockResolvedValue([
      { identifier: 'fr-FR', language: 'fr-FR' },
    ]);
    const source = new ExpoSpeechOutputDataSource();

    await expect(source.speak('Hello', 'en-US')).rejects.toThrow(
      'SPEECH_VOICE_UNAVAILABLE',
    );
    expect(mockSpeech.speak).not.toHaveBeenCalled();
  });

  it('waits for the matching device voice to finish speaking', async () => {
    mockSpeech.getAvailableVoicesAsync.mockResolvedValue([
      { identifier: 'en-GB-local', language: 'en-GB' },
    ]);
    mockSpeech.speak.mockImplementation(
      (_text: string, options: { onDone: () => void }) => options.onDone(),
    );
    const source = new ExpoSpeechOutputDataSource();

    await expect(source.speak('Hello', 'en-US')).resolves.toBeUndefined();
    expect(mockSpeech.speak).toHaveBeenCalledWith(
      'Hello',
      expect.objectContaining({
        language: 'en-US',
        voice: 'en-GB-local',
      }),
    );
  });

  it('surfaces text-to-speech errors without reporting success', async () => {
    const failure = new Error('TTS engine failed');
    mockSpeech.getAvailableVoicesAsync.mockResolvedValue([
      { identifier: 'ne-NP-local', language: 'ne-NP' },
    ]);
    mockSpeech.speak.mockImplementation(
      (_text: string, options: { onError: (error: Error) => void }) =>
        options.onError(failure),
    );
    const source = new ExpoSpeechOutputDataSource();

    await expect(source.speak('नमस्कार', 'ne-NP')).rejects.toBe(failure);
  });
});
