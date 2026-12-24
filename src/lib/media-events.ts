type MediaState = {
  track: string | null;
  artist: string | null;
  release: string | null;
  image: string | null;
  playbackStatus: string;
  position: number;
  duration: number;
  volume: number | null;
  controls: Record<string, boolean> | null;
  app: string | null;
  audioDevice: string | null;
  ts: number;
};

type MediaCommand = {
  action: string;
  value?: number;
  ts: number;
};

type Listener = {
  type: "state" | "command";
  userId: string;
  controller: ReadableStreamDefaultController;
};

const listeners: Set<Listener> = new Set();

function sendSSE(controller: ReadableStreamDefaultController, event: string, data: unknown) {
  try {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    controller.enqueue(new TextEncoder().encode(payload));
  } catch {
    // client disconnected
  }
}

export function subscribeState(userId: string, controller: ReadableStreamDefaultController) {
  const listener: Listener = { type: "state", userId, controller };
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function subscribeCommands(userId: string, controller: ReadableStreamDefaultController) {
  const listener: Listener = { type: "command", userId, controller };
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function publishState(userId: string, state: MediaState) {
  for (const l of listeners) {
    if (l.type === "state" && l.userId === userId) {
      sendSSE(l.controller, "media-state", state);
    }
  }
}

export function publishCommand(userId: string, command: MediaCommand) {
  for (const l of listeners) {
    if (l.type === "command" && l.userId === userId) {
      sendSSE(l.controller, "media-command", command);
    }
  }
}

export function getListenerCount(userId: string, type: "state" | "command") {
  let count = 0;
  for (const l of listeners) {
    if (l.userId === userId && l.type === type) count++;
  }
  return count;
}
