<template>
  <nav ref="root" class="timeline" :aria-label="ui.timeline">
    <ol>
      <li v-for="stop in timeline" :key="stop.slug" :style="{ '--years': stop.weight }">
        <SiteLink
          :to="stop.to"
          :data-stop="stop.slug"
          :class="{ here: stop.lit }"
          :aria-current="stop.here ? 'page' : undefined"
        >
          {{ stop.name }}<small>{{ stop.from }}</small>
        </SiteLink>
      </li>
    </ol>
    <svg
      ref="marker"
      class="timeline-ship"
      viewBox="0 0 26 14"
      width="26"
      height="14"
      aria-hidden="true"
    >
      <path d="M25 7 15 2H6L3 0v14l3-2h9z" fill="currentColor" />
    </svg>
  </nav>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import { jobs, next, ui } from '../content';
import { mix } from '../ship/maths';
import type { MarkerMove } from '../ship/ship';
import { usedAt } from '../site/lookup';
import { stopOf, type Route } from '../site/routes';
import { useSite } from '../site/site';
import SiteLink from './SiteLink.vue';

const { state } = useSite();
const root = useTemplateRef('root');
const marker = useTemplateRef('marker');

const timeline = computed(() => {
  const { route } = state;
  const here = route.page === 'ship' ? route.job : stopOf(route);
  return [
    ...jobs.map((job, index) => ({
      slug: job.slug,
      name: job.name,
      from: String(job.from),
      // The space after a stop grows with the years spent there. A short one still fits its name.
      weight: Math.max(1.6, (jobs[index + 1]?.from ?? job.from + 2) - job.from),
      here: here === job.slug,
      lit: here === job.slug || (route.page === 'tool' && usedAt(job, route.tool)),
      to: (route.page === 'ship' && route.job !== job.slug
        ? { page: 'ship', job: job.slug }
        : { page: 'job', job: job.slug }) satisfies Route,
    })),
    {
      slug: 'next',
      name: next.name,
      from: '?',
      weight: 1.2,
      here: here === 'next',
      lit: here === 'next',
      to: { page: 'next' } satisfies Route,
    },
  ];
});

/** Runs the small ship from one stop to another, while the large one flies. */
function moveMarker(move: MarkerMove | null) {
  if (!marker.value) return;
  marker.value.style.opacity = move ? '1' : '0';
  if (!move) return;
  const [from, to] = [move.from, move.to].map((stop) =>
    root.value?.querySelector<HTMLElement>(`[data-stop="${stop}"]`),
  );
  if (!from || !to) return;
  const x = mix(from.offsetLeft, to.offsetLeft, move.share);
  marker.value.style.transform = `translateX(${x}px)${to.offsetLeft < from.offsetLeft ? ' scaleX(-1)' : ''}`;
}

defineExpose({ moveMarker });
</script>
