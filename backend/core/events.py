import asyncio
from collections import defaultdict
from contextlib import contextmanager


class Events:
    def __init__(self):
        self.queues = defaultdict(set)

    @contextmanager
    def subscribe(self, user_id):
        queue = asyncio.Queue(maxsize=128)
        self.queues[user_id].add(queue)
        try:
            yield queue
        finally:
            self.queues[user_id].discard(queue)
            if not self.queues[user_id]:
                del self.queues[user_id]

    def publish(self, user_id, event):
        for queue in self.queues.get(user_id, ()):
            if queue.full():
                queue.get_nowait()
            queue.put_nowait(event)

    def broadcast(self):
        for user_id in self.queues:
            self.publish(user_id, {"type": "refresh"})
