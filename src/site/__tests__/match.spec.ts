import { describe, expect, it } from 'vitest';
import { matchTools } from '../match';

// The brief for this site: “Do we match?” finds the tools in a job advert, and claims no others.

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
});
