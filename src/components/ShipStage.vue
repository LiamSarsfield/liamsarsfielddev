<template>
  <section class="stage" :aria-label="ui.stage">
    <canvas ref="canvas" role="img" :aria-label="ui.canvas"></canvas>
    <input
      ref="prompt"
      v-model="state.typed"
      class="prompt"
      :aria-label="ui.input"
      autocomplete="off"
      autocapitalize="none"
      spellcheck="false"
      maxlength="60"
    />
    <LayerNotes v-if="state.route.page === 'ship'" ref="notes" :slug="state.route.job" />
    <p class="caption" :class="{ on: caption }" role="status">{{ caption }}</p>
    <p v-if="state.focused?.label && !state.focused.onGlass" class="focused" aria-hidden="true">
      {{ state.focused.label }}
    </p>
    <input
      v-show="state.xray && state.route.page === 'ship'"
      v-model.number="xrayLine"
      class="xray-line"
      type="range"
      min="0"
      max="100"
      :aria-label="ui.line"
    />
    <template v-if="state.flight.phase !== 'off'">
      <button
        v-for="side in [-1, 1] as const"
        v-show="state.flight.phase !== 'done'"
        :key="side"
        type="button"
        class="paddle"
        :class="{ right: side === 1 }"
        :aria-label="side === 1 ? ui.right : ui.left"
        @pointerdown.prevent.stop="nudge(side)"
        @click="onPaddleKey($event, side)"
      >
        {{ side === 1 ? '›' : '‹' }}
      </button>
      <div class="flight">
        <p role="status">{{ message }}</p>
        <p v-if="state.flight.phase === 'flying'">
          {{ state.flight.place }}{{ flight.progress(state.flight.dodged, rocks) }}
        </p>
        <div v-if="state.flight.phase === 'done'">
          <SiteLink class="button" :to="{ page: 'job', job: latestJob.slug }">{{
            flight.open(latestJob.name)
          }}</SiteLink>
          <button type="button" @click="open({ page: 'fly' })">{{ flight.again }}</button>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { flight, ui } from '../content';
import { WAVES } from '../ship/flight';
import { latestJob } from '../site/lookup';
import { useSite } from '../site/site';
import LayerNotes from './LayerNotes.vue';
import SiteLink from './SiteLink.vue';

const { state, nudge, open } = useSite();
const canvas = useTemplateRef('canvas');
const prompt = useTemplateRef('prompt');
const notes = useTemplateRef('notes');
const xrayLine = ref(33);
const rocks = WAVES.length;

const caption = computed(() => (state.opening ? ui.skip : state.caption));

const message = computed(() => {
  const { phase, dodged } = state.flight;
  if (phase === 'waiting') return flight.start;
  return phase === 'done' ? flight.finish(dodged, rocks, latestJob.name) : '';
});

/** A pointer already steered on the way down. Only a key press arrives with no click count. */
function onPaddleKey(event: MouseEvent, side: -1 | 1) {
  if (event.detail === 0) nudge(side);
}

defineExpose({ canvas, prompt, notes, xrayLine });
</script>
