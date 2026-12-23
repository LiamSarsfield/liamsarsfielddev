import { otherTools, toolAliases } from '../content';
import { allTools } from './lookup';

export interface MatchResult {
  yes: string[];
  no: string[];
}

/** Longer text than this is an advert, whatever its words. */
const LONGEST_LIST = 60;
/** One of these makes even a short text an advert, because a bare list of tools has no use for it. */
const PROSE = new RegExp(
  `\\b(${[
    'a an the this that these i we you us our your they their who it as at by for from in of to',
    'am is are be can has have had must will would should need needs needed want wants wanted',
    'use uses used using know knows like looking seeking hiring join work works working write',
    'writes writing build builds building experience experienced knowledge skills required',
    'years role job team someone developer developers engineer engineers junior senior software',
  ]
    .join(' ')
    .replaceAll(' ', '|')})\\b`,
  'i',
);
/** These only join the names in a list, or belong to one, as in “Ruby on Rails”. */
const JOINS = new Set(['and', 'or', 'on', 'plus', 'with']);

const namesOf = (tool: string) => [tool, ...(toolAliases[tool] ?? [])];
const escaped = (text: string) => text.replace(/[.+*?^$()|[\]{}\\]/g, '\\$&');

/** Finds any of the names as a whole word. The longest goes first, so “Vue.js” leaves no “.js”. */
const anyOf = (names: string[], flags: string) =>
  new RegExp(
    `(^|[^A-Za-z0-9+#.])(${names
      .sort((a, b) => b.length - a.length)
      .map(escaped)
      .join('|')})(?![A-Za-z0-9+#]|\\.[a-z])`,
    flags,
  );
const everyName = anyOf([...allTools, ...otherTools].flatMap(namesOf), 'gi');

/**
 * Finds the tools named in a text. In an advert the case has to match, so "go" the verb is not Go
 * the language. In a short bare list it does not, and a name nobody knows counts as a tool too.
 */
export function matchTools(text: string): MatchResult {
  const isList = text.length <= LONGEST_LIST && !PROSE.test(text);
  const isNamed = (tool: string) => anyOf(namesOf(tool), isList ? 'i' : '').test(text);
  const yes = allTools.filter(isNamed);
  const no = otherTools.filter(isNamed);
  if (isList) {
    const others = text
      .replace(everyName, ' ')
      .split(/[\s,;]+/)
      .map((word) => word.replace(/^[^\p{L}\p{N}.]+|[^\p{L}\p{N}+#]+$/gu, ''));
    no.push(...others.filter((word) => word && !JOINS.has(word.toLowerCase())));
  }
  return { yes, no };
}
