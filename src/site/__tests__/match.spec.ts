import { describe, expect, it } from 'vitest';
import { otherTools } from '../../content';
import { allTools } from '../lookup';
import { matchTools } from '../match';

// The brief for this site: “Do we match?” finds the tools in a job advert, and claims no others.

/** Known, but not mine. A later job may use any one of them. */
const missing = otherTools.find((tool) => !allTools.includes(tool))!;

const advert = `We go further. You will react quickly, and write Go services and TypeScript apps on
Kubernetes. Experience with Node.js, Postgres or Rust is a bonus, and C++ is not needed.`;

describe('do we match', () => {
  it('finds the tools an advert names, and not the verbs that look like them', () => {
    const { yes, no } = matchTools(advert);
    expect(yes).toEqual(
      expect.arrayContaining(['Go', 'Kubernetes', 'Node', 'PostgreSQL', 'TypeScript']),
    );
    expect([...yes, ...no]).toContain('Rust');
    expect([...yes, ...no]).not.toContain('React');
  });

  it('does not take “go” for the language', () => {
    expect(matchTools(advert.replace('Go services', 'services')).yes).not.toContain('Go');
  });

  it('reads a short list in any case, and says which tools it does not know', () => {
    const { yes, no } = matchTools('react go cobol');
    expect(yes.sort()).toEqual(['Go', 'React']);
    expect(no).toEqual(['cobol']);
  });

  it('counts the tools in a list, and not what joins them', () => {
    expect(matchTools(`react, go and\n${missing}, prolog on vax or cobol.`)).toEqual({
      yes: expect.arrayContaining(['React', 'Go']),
      no: [missing, 'prolog', 'vax', 'cobol'],
    });
  });

  it.each([`We use React, Go and ${missing}.`, `Senior developer: React, Go, ${missing}`])(
    'reads “%s” as an advert, however short',
    (text) => {
      const { yes, no } = matchTools(text);
      expect(yes.sort()).toEqual(['Go', 'React']);
      expect(no).toEqual([missing]);
    },
  );

  it.each(['react native', 'You will write React Native apps.'])(
    'does not take the longer name in “%s” for React',
    (text) => {
      const { yes, no } = matchTools(text);
      expect([...yes, ...no]).toEqual(['React Native']);
    },
  );

  it('finds React beside React Native', () => {
    const { yes, no } = matchTools('React Native, React');
    expect([...yes, ...no].sort()).toEqual(['React', 'React Native']);
  });
});
