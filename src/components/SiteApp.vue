<template>
  <div
    class="site"
    :data-page="state.route.page"
    :class="{
      flying: state.flight.phase !== 'off',
      near: state.near,
      opening: state.opening,
      drawing: state.drawing,
      leaving: state.route.page === 'plain',
      gone: state.gone,
    }"
  >
    <a class="skip" href="#words" @click.prevent="focusWords">{{ ui.skipToWords }}</a>
    <ShipStage ref="stage" />
    <WorkTimeline ref="timeline" />
    <ShipControls />
    <PageWords v-if="state.route.page !== 'plain'" ref="words" />
    <SiteNav @type="type" @fill="fillScreen" />
    <p class="slow" role="status">
      {{ ui.slow }} <button type="button" @click="launch">{{ ui.tryAnyway }}</button>
    </p>
    <p class="unseen" aria-live="polite">{{ announced }}</p>
  </div>
  <PlainPage v-if="state.route.page === 'home' || state.route.page === 'plain'" />
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { ui } from '../content';
import { headingOf, titleOf } from '../site/routes';
import { useSite } from '../site/site';
import PageWords from './PageWords.vue';
import PlainPage from './PlainPage.vue';
import ShipControls from './ShipControls.vue';
import ShipStage from './ShipStage.vue';
import SiteNav from './SiteNav.vue';
import WorkTimeline from './WorkTimeline.vue';

/** The same rule as in `styles/ship.css`: when the words go under the ship. */
const STACKED = '(max-width: 900px), (max-aspect-ratio: 1/1), (max-height: 540px)';
const VISITED = 'visited';

const site = useSite();
const { state } = site;
const stage = useTemplateRef('stage');
const timeline = useTemplateRef('timeline');
const words = useTemplateRef('words');
const isStacked = ref(false);
const announced = ref('');
let stopShip: (() => void) | undefined;
let isLaunching = false;

/** Set on the page before it is drawn, so nothing jumps when the ship arrives. */
const wantsShip = () => document.documentElement.classList.contains('ship');
const canHaveShip = () => document.documentElement.classList.contains('can-have-ship');

function isFirstVisit() {
  try {
    return !localStorage.getItem(VISITED);
  } catch {
    // Storage is blocked, so there is no way to know. Nobody should sit through it each time.
    return false;
  }
}

function rememberVisit() {
  try {
    localStorage.setItem(VISITED, 'yes');
  } catch {
    // Storage is blocked, and then the opening never plays either.
  }
}

async function launch() {
  if (isLaunching || stopShip) return;
  isLaunching = true;
  document.documentElement.classList.add('ship');
  await nextTick();
  const { canvas, prompt } = stage.value!;
  try {
    const { startShip } = await import('../ship/start');
    stopShip = await startShip(
      site,
      {
        canvas: canvas!,
        prompt: prompt!,
        isStacked: () => isStacked.value,
        placeNotes(places) {
          const notes = stage.value?.notes;
          if (!notes || (!places && !notes.shown)) return;
          notes.shown = places !== null;
          notes.places = places ?? [];
        },
        lightNote(layer) {
          if (stage.value?.notes) stage.value.notes.lit = layer;
        },
        moveMarker: (move) => timeline.value?.moveMarker(move),
        xrayLine: () => stage.value?.xrayLine ?? 50,
        tint: (colour) => document.documentElement.style.setProperty('--lit', colour),
      },
      {
        opening: state.route.page === 'home' && isFirstVisit(),
        isSlow: document.documentElement.classList.contains('slow-ship'),
        onLost: showWords,
      },
    );
    if (stopShip) {
      document.documentElement.classList.add('can-have-ship');
      document.documentElement.classList.remove('slow-ship');
      rememberVisit();
    }
  } catch (error) {
    console.error(error);
  }
  isLaunching = false;
  if (!stopShip) showWords();
}

/** Without the ship the page is its words, on paper. */
function showWords() {
  stopShip = undefined;
  document.documentElement.classList.remove('ship', 'can-have-ship', 'slow-ship');
}

function focusWords() {
  // The first page has two, and shows the one that fits.
  const mains = [...document.querySelectorAll('main')];
  mains.find((main) => main.checkVisibility())?.focus();
}

function type() {
  state.near = true;
  stage.value?.prompt?.focus();
}

function fillScreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
}

watch(
  () => state.route,
  async (route) => {
    const hadFocus = words.value?.$el.contains(document.activeElement);
    document.title = titleOf(route);
    announced.value = headingOf(route);
    await nextTick();
    // The link that was pressed is gone, and focus would fall back to the top of the page.
    if (hadFocus && !document.activeElement?.closest('#words')) {
      document.getElementById('words')?.focus({ preventScroll: true });
    }
    if (!state.touring) scrollTo({ top: 0, behavior: 'instant' });
    // Someone who came to the plain page first has not had the ship yet.
    if (route.page !== 'plain' && canHaveShip() && !wantsShip()) void launch();
  },
);

onMounted(() => {
  const stacked = matchMedia(STACKED);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const read = () => {
    isStacked.value = stacked.matches;
    site.setStill(still.matches);
  };
  read();
  stacked.addEventListener('change', read);
  still.addEventListener('change', read);
  addEventListener('popstate', site.followAddress);
  onBeforeUnmount(() => {
    stacked.removeEventListener('change', read);
    still.removeEventListener('change', read);
    removeEventListener('popstate', site.followAddress);
    stopShip?.();
  });

  // The served page cannot know what comes after the `?`, or which address was not found.
  site.followAddress();
  if (wantsShip()) void launch();
});
</script>
