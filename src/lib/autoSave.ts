/** What decides whether a freshly shown phrase saves itself. */
export interface AutoSaveInput {
  /** The library for this language has been read. Without this, a slow read would let a lookup overwrite a phrase that is already saved. */
  libraryReady: boolean;
  /** This phrase is already in the library, so its status and review history must be left alone. */
  alreadySaved: boolean;
  /** This card already tried once, for example before the learner pressed Remove. A removed phrase must stay removed. */
  alreadyTried: boolean;
}

/** Whether a freshly shown phrase should save itself. Pure, so it can be tested without React. */
export function shouldAutoSave({ libraryReady, alreadySaved, alreadyTried }: AutoSaveInput): boolean {
  return libraryReady && !alreadySaved && !alreadyTried;
}
