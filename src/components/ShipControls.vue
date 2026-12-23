<template>
  <nav class="controls" :aria-label="ui.controls">
    <template v-if="page === 'ship'">
      <SiteLink :to="{ page: 'home' }">{{ ui.closeShip }}</SiteLink>
      <SiteLink v-if="onJob" :to="{ page: 'ship' }">{{ ui.thisSite }}</SiteLink>
      <button type="button" :aria-pressed="state.xray" @click="act('xray')">{{ ui.xray }}</button>
      <button type="button" @click="act('request')">{{ ui.request }}</button>
    </template>
    <SiteLink v-else-if="page === 'fly'" :to="{ page: 'home' }">{{ ui.closeShip }}</SiteLink>
    <template v-else>
      <SiteLink :to="{ page: 'ship' }">{{ ui.openShip }}</SiteLink>
      <button v-if="page === 'job' || page === 'work'" type="button" @click="act('apart')">
        {{ state.apart ? ui.together : ui.apart }}
      </button>
      <button v-if="page === 'home' || state.touring" type="button" @click="act('play')">
        {{ state.touring ? ui.stop : ui.play }}
      </button>
      <SiteLink class="needs-motion" :to="{ page: 'fly' }">{{ ui.fly }}</SiteLink>
    </template>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ui } from '../content';
import { useSite } from '../site/site';
import SiteLink from './SiteLink.vue';

const { state, act } = useSite();

const page = computed(() => (state.route.page === 'follow' ? 'home' : state.route.page));
const onJob = computed(() => state.route.page === 'ship' && state.route.job);
</script>
