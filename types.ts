
export interface VoiceOption {
  name: string;
  value: 'Zephyr' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir';
}

export const AVAILABLE_VOICES: VoiceOption[] = [
  { name: 'Zephyr (Friendly)', value: 'Zephyr' },
  { name: 'Puck (Playful)', value: 'Puck' },
  { name: 'Charon (Formal)', value: 'Charon' },
  { name: 'Kore (Calm)', value: 'Kore' },
  { name: 'Fenrir (Energetic)', value: 'Fenrir' },
];

export interface TranscriptionMessage {
  id: number;
  speaker: 'user' | 'model';
  text: string;
  isFinal: boolean;
}
