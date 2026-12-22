import { randomUUID } from 'expo-crypto';

/** A new random UUID (v4) for a row id. */
export const newId = (): string => randomUUID();
