// 同じ PC のほかのタブ・ウィンドウへの知らせ（BroadcastChannel）。名前ごとに 1 つだけ作る。使えない所では null
const channels = new Map<string, BroadcastChannel>();

export function sharedChannel(name: string): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") {
    return null;
  }
  let channel = channels.get(name);
  if (!channel) {
    channel = new BroadcastChannel(name);
    channels.set(name, channel);
  }
  return channel;
}
