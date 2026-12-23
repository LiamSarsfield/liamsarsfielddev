import { otherTools, toolAliases } from '../content';
import { allTools } from './lookup';

export interface MatchResult {
  yes: string[];
  no: string[];
}

const namesOf = (tool: string) => [tool, ...(toolAliases[tool] ?? [])];
const escaped = (text: string) => text.replace(/[.+*?^$()|[\]{}\\]/g, '\\$&');

/**
 * Finds the tools named in a text. In a pasted advert the case has to match, so "go" the verb is
 * not Go the language. In a short typed list it does not.
 */
export function matchTools(text: string, short = text.length < 60): MatchResult {
  const names = (tool: string) =>
    new RegExp(
      `(^|[^A-Za-z0-9+#.])(${namesOf(tool).map(escaped).join('|')})(?![A-Za-z0-9+#]|\\.[a-z])`,
      short ? 'i' : '',
    ).test(text);
  const yes = allTools.filter(names);
  const no = otherTools.filter(names);
  if (short) {
    const known = new Set(
      [...allTools, ...otherTools].flatMap(namesOf).join(' ').toLowerCase().split(' '),
    );
    no.push(...text.split(/[ ,]+/).filter((word) => word && !known.has(word.toLowerCase())));
  }
  return { yes, no };
}
