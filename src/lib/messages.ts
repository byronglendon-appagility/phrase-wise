import { ApiRequestError } from './api';
import { brand } from './brand';

/** Plain-English text for each way a phrase request can fail. */
export function describeApiError(err: unknown): string {
  if (!(err instanceof ApiRequestError)) {
    return 'Something went wrong. Please try again.';
  }
  if (err.status === 0) {
    return 'You are offline. New phrases need a connection, but your saved phrases still work.';
  }
  switch (err.detail?.error) {
    case 'not_allowed':
      return 'Only approved accounts can create new phrases. You can still use the starter list and your saved phrases.';
    case 'cap':
      return err.detail.capScope === 'global'
        ? `${brand.appName} has reached its daily limit of new phrases for everyone. It resets at midnight New Zealand time. Phrases already made still work.`
        : 'You have reached your daily limit of new phrases. It resets at midnight New Zealand time. Phrases already made still work.';
    case 'generation_failed':
      return 'That phrase could not be made this time. Nothing was counted. Please try again.';
    case 'unauthenticated':
      return 'Please sign out and sign in again.';
    case 'invalid':
      return err.detail.message;
    default:
      return 'The server had a problem. Please try again in a moment.';
  }
}

/** Plain-English text for each way a word lookup or a word clip can fail. */
export function describeWordError(err: unknown): string {
  if (!(err instanceof ApiRequestError)) {
    return 'Something went wrong. Please try again.';
  }
  if (err.status === 0) {
    return 'Looking up words needs a connection.';
  }
  switch (err.detail?.error) {
    case 'not_allowed':
      return 'Only approved accounts can look up new words. Words already looked up still work.';
    case 'cap':
      return err.detail.capScope === 'global'
        ? `${brand.appName} has reached its daily limit of word lookups for everyone. It resets at midnight New Zealand time. Words already looked up still work.`
        : 'You have reached your daily limit of word lookups. It resets at midnight New Zealand time. Words already looked up still work.';
    case 'generation_failed':
      return 'That word could not be looked up. Nothing was counted. Please try again.';
    default:
      return describeApiError(err);
  }
}
