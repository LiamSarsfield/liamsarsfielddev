import { beforeEach, describe, expect, it } from 'vitest';
import { otherTools, ship as shipWords } from '../../content';
import { allTools } from '../lookup';
import { createSite } from '../site';

// The brief for this site: “Do we match?” takes a list of tools, and a result from my CV is only told
// of the job it came from.

const missing = otherTools.find((tool) => !allTools.includes(tool))!;

beforeEach(() => history.replaceState(null, '', '/'));

describe('the match page', () => {
  it('compares a bare list of tools, and keeps it out of the address', () => {
    const site = createSite({ page: 'match' });
    site.run(`react go ${missing}`);
    expect(site.state.match).toEqual({
      yes: expect.arrayContaining(['React', 'Go']),
      no: [missing],
    });
    expect(location.pathname + location.search).toBe('/match/');
  });

  it('takes a short advert at the prompt, and counts its tools only', () => {
    const site = createSite({ page: 'match' });
    site.run(`We use React, Go and ${missing}.`);
    expect(site.state.match?.yes).toHaveLength(2);
    expect(site.state.match?.no).toEqual([missing]);
    expect(location.pathname + location.search).toBe('/match/');
  });

  it('still goes to a page that is named', () => {
    const site = createSite({ page: 'match' });
    site.run('home');
    expect(site.state.route).toEqual({ page: 'home' });
  });
});

describe('a slow request', () => {
  it('is shown at the job where I rebuilt the slow parts, whichever job was open', () => {
    const site = createSite({ page: 'ship', job: 'college' });
    site.act('trace');
    expect(site.state.route).toEqual({ page: 'ship', job: 'wp-engine' });
    expect(site.state.caption).toBe(shipWords.traceStill('WP Engine'));
  });

  it('leaves an ordinary one at the job that is open', () => {
    const site = createSite({ page: 'ship', job: 'college' });
    site.act('request');
    expect(site.state.route).toEqual({ page: 'ship', job: 'college' });
  });
});
