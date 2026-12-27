import { fromFragment } from '../core/encoding.js';
import { DecodeError } from '../core/errors.js';
import { canMerge } from '../core/merge.js';

/**
 * What to do with an address, knowing which meetings are in the device. It only decides, so every
 * case can be tested without a browser.
 *
 * | Address            | In the device           | Result                                     |
 * | ------------------ | ----------------------- | ------------------------------------------ |
 * | without a meeting  | —                       | home                                       |
 * | cannot be read     | —                       | broken                                     |
 * | a meeting          | nothing                 | open: whoever opens it is new here         |
 * | a meeting          | a copy of it            | merge: the copy, plus what the link brings |
 * | a meeting          | same key, other meeting | conflict: a link never replaces a copy     |
 *
 * The last one does not happen by accident. Without it, somebody who knows a link could build
 * another one that deletes what a person has stored.
 *
 * @param {string} fragment location.hash
 * @param {(key: string) => import('../services/drafts.js').Draft | null} loadDraft
 * @returns {{ type: 'home' } | { type: 'broken', code: string } | { type: 'open', link: object }
 *   | { type: 'merge' | 'conflict', link: object, draft: object }}
 */
export function resolveAddress(fragment, loadDraft) {
  let link;
  try {
    link = fromFragment(fragment);
  } catch (error) {
    if (error instanceof DecodeError) return { type: 'broken', code: error.code };
    throw error;
  }
  if (link === null) return { type: 'home' };

  const draft = loadDraft(link.key);
  if (draft === null) return { type: 'open', link };
  return { type: canMerge(draft.meeting, link) ? 'merge' : 'conflict', link, draft };
}
