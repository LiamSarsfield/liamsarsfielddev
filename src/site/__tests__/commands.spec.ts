import { describe, expect, it } from 'vitest';
import { help } from '../../content';
import { interpret } from '../commands';

// The brief for this site: a visitor may type a job, a skill or a command, in their own words.

describe('a typed line', () => {
  it.each([
    ['Automattic', { go: { page: 'job', job: 'automattic' } }],
    ['cd wp-engine', { go: { page: 'job', job: 'wp-engine' } }],
    ['PHP', { go: { page: 'tool', tool: 'PHP' } }],
    // Used in a side project only, and written as people write it.
    ['Node.js', { go: { page: 'tool', tool: 'Node' } }],
    ['boost', { do: 'boostOn' }],
    ['lcp', { go: { page: 'work', job: 'automattic', work: 'lcp-images' } }],
    ['performance', { go: { page: 'follow', subject: 'performance' } }],
    ['match react, go', { match: 'react, go' }],
    ['diff college automattic', { go: { page: 'compare', from: 'college', to: 'automattic' } }],
    ['f1', { go: { page: 'fly' } }],
    ['make me a sandwich', { go: { page: 'unknown', typed: 'make me a sandwich' } }],
  ])('“%s” does what it says', (line, command) => expect(interpret(line)).toEqual(command));

  it('does nothing when it is empty', () => expect(interpret('  ')).toBeUndefined());

  it.each(help.rows)('“%s” from the help page is known', (word) => {
    expect(interpret(word)).not.toHaveProperty('go.page', 'unknown');
  });
});
