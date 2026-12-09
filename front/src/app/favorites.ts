import { useCallback, useEffect, useState } from "react";

import { getFavorites } from "@/api/home";
import { sharedChannel } from "@/lib/channel";
import type { Favorite } from "@/types/favorite";

// お気に入りが変わったことを、この画面の部品（お気に入りバー・ホームの一覧）とほかのタブ・ウィンドウに知らせる（FN0601-BR09）
const CHANNEL = "ari-works-favorites";
const listeners = new Set<() => void>();
let listening = false;

function favoritesChannel() {
  const channel = sharedChannel(CHANNEL);
  if (channel && !listening) {
    listening = true;
    channel.addEventListener("message", () => listeners.forEach((listener) => listener()));
  }
  return channel;
}

export function notifyFavoritesChanged() {
  listeners.forEach((listener) => listener());
  favoritesChannel()?.postMessage("changed");
}

export function onFavoritesChanged(listener: () => void) {
  favoritesChannel();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// お気に入りの一覧。ほかで変えたら読み直す。null は読み込み中
export function useFavoriteList() {
  const [favorites, setFavorites] = useState<Favorite[] | null>(null);
  const load = useCallback(
    () =>
      getFavorites()
        .then((response) => setFavorites(response.favoriteList))
        .catch((error: unknown) => {
          console.error("お気に入りの取得に失敗しました", error);
          setFavorites((current) => current ?? []);
        }),
    [],
  );
  useEffect(() => {
    void load();
    return onFavoritesChanged(() => void load());
  }, [load]);
  return { favorites, setFavorites, reload: load };
}
