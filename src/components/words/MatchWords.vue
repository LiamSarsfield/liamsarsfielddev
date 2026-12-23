<template>
  <h1>{{ match.title }}</h1>
  <template v-if="state.match">
    <p v-if="total" class="lit" role="status">
      {{ match.score(state.match.yes.length, total) }} {{ match.about }}
    </p>
    <p v-else role="status">{{ match.noneFound }}</p>
    <ToolTags :tools="state.match.yes" />
    <p v-if="state.match.no.length">{{ match.missing }}: {{ state.match.no.join(', ') }}</p>
  </template>
  <form @submit.prevent="compareTools(text)">
    <label for="advert">{{ match.ask }}</label>
    <textarea id="advert" v-model="text" rows="3" :placeholder="match.field"></textarea>
    <button type="submit" class="row">{{ match.check }}</button>
  </form>
  <p>{{ match.private }}</p>
  <div class="tags">
    <button type="button" :data-key="`run:${match.example}`" @click="run(match.example)">
      {{ match.example }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { match } from '../../content';
import { useSite } from '../../site/site';
import ToolTags from './ToolTags.vue';

const { state, compareTools, run } = useSite();
const text = ref('');
const total = computed(() => (state.match ? state.match.yes.length + state.match.no.length : 0));
</script>
