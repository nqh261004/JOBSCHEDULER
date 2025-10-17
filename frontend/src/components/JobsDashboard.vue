<template>
  <h1>Dashboard</h1>
  <table>
    <thead>
      <tr>
        <th>ID</th>
        <th>Tên Job</th>
        <th>Loại</th>
        <th>Trạng thái</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="job in jobs" :key="job.id">
        <td>{{ job.id }}</td>
        <td>{{ job.name }}</td>
        <td>{{ job.type }}</td>
        <td>{{ job.status }}</td>
      </tr>
    </tbody>
  </table>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

const jobs = ref([]);

async function fetchJobs() {
  try {
    const response = await axios.get('http://localhost:3000/jobs');
    jobs.value = response.data;
  } catch (error) {
    console.error('Failed to fetch jobs:', error);
  }
}

onMounted(fetchJobs);
</script>