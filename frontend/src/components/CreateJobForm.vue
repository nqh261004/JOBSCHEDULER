<template>
  <form @submit.prevent="createJob">
    <div>
      <label>Tên Job:</label>
      <input v-model="form.name" type="text" required />
    </div>
    <div>
      <label>Loại Job:</label>
      <select v-model="form.type" required>
        <option value="cron">Cron Job</option>
        <option value="interval">Interval Job</option>
        <option value="timeout">Timeout Job</option>
      </select>
    </div>

    <div v-if="form.type === 'cron'">
      <label>Biểu thức Cron:</label>
      <input v-model="form.schedule_config" type="text" placeholder="e.g. 0 9 * * *" required />
    </div>
    <div v-if="form.type === 'interval' || form.type === 'timeout'">
      <label>Thời gian (ms):</label>
      <input v-model="form.schedule_config" type="number" placeholder="e.g. 10000" required />
    </div>

    <button type="submit">Tạo Job</button>
  </form>
</template>

<script setup>
import { ref } from 'vue';
import axios from 'axios';

const form = ref({
  name: '',
  type: '',
  schedule_config: null,
  task_name: 'default-task'
});

async function createJob() {
  try {
    await axios.post('http://localhost:3000/jobs', form.value);
    alert('Thành công tạo job');
  } catch (error) {
    alert('Tạo job thất bại');
  }
}
</script>