<template>
  <h1>{{ info.title }}</h1>
  <dl>
    <div v-for="row in infoRows(state.speed)" :key="row.name">
      <dt>{{ row.name }}</dt>
      <dd>{{ row.value }}</dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { info } from '../../content';
import { infoRows } from '../../site/lookup';
import { useSite } from '../../site/site';

const { state } = useSite();
</script>
