<template>
  <div class="layers" :class="{ on: shown && !state.xray, asking: lit !== null }">
    <div
      v-for="(layer, index) in layers"
      :key="index"
      class="layer"
      :class="{ faint: layer.empty, on: lit === index }"
      :style="{ transform: places[index]?.move }"
    >
      <b>{{ layer.name }}</b> {{ layer.about }}<br />
      <SiteLink v-for="tool in layer.tools" :key="tool" :to="{ page: 'tool', tool }">{{
        tool
      }}</SiteLink>
    </div>
    <svg aria-hidden="true">
      <path v-for="(_, index) in layers" :key="index" :d="places[index]?.line" />
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { NotePlace } from '../ship/ship';
import { jobBy, layersOf } from '../site/lookup';
import { useSite } from '../site/site';
import SiteLink from './SiteLink.vue';

const props = defineProps<{ slug?: string }>();

const { state } = useSite();
const layers = computed(() => layersOf(props.slug ? jobBy(props.slug) : undefined));

/** Set by the ship on each frame: where each note goes, and the line from it to its layer. */
const places = ref<NotePlace[]>([]);
const shown = ref(false);
/** The layer a request is passing through. */
const lit = ref<number | null>(null);

defineExpose({ places, shown, lit });
</script>
