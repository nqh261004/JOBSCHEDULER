import { Queue } from 'bullmq';

const myQueue = new Queue('job-queue', {
  connection: {
    host: '127.0.0.1',
    port: 6379,
  },
});

async function clearQueue() {
  await myQueue.drain();   // xóa toàn bộ job đang chờ
  await myQueue.clean(0, 0, 'completed'); // xóa job đã hoàn thành
  await myQueue.clean(0, 0, 'failed');    // xóa job đã fail
  console.log('Queue cleared');
  process.exit(0);
}

clearQueue();
