import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

import type { RunningVersion } from './version-lines';

/** The app that is running right now, as the phone reports it. */
export function runningApp(): RunningVersion {
  return {
    version: Constants.expoConfig?.version ?? 'unknown',
    build: Constants.expoConfig?.ios?.buildNumber ?? 'unknown',
    inExpoGo: isRunningInExpoGo(),
    updatedAt: Updates.isEmbeddedLaunch ? null : Updates.createdAt,
  };
}
