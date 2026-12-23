<template>
  <h1>{{ help.title }}</h1>
  <ul class="rows">
    <li v-for="[word, about] in help.rows" :key="word">
      <button type="button" :data-key="`run:${word}`" @click="run(word)">
        {{ word }}<small>{{ about }}</small>
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { help } from '../../content';
import { useSite } from '../../site/site';

const { run } = useSite();
</script>
