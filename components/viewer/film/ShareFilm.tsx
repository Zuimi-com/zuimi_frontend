"use client";

import type { Film } from "@/lib/viewer/types";

import RepostButton from "../community/RepostButton";

type Props = {
  film: Film;
  placement?: "actions" | "card" | "spotlight" | "player";
  onOpenChange?: (open: boolean) => void;
};

export default function ShareFilm({ film, placement = "actions", onOpenChange }: Props) {
  const styles = {
    actions: "btn sm",
    card: "share-film",
    spotlight: "share-spotlight",
    player: "icon",
  };
  return (
    <RepostButton key={film.id} film={film} source={{ kind: "film", id: film.id }}
      label={placement === "actions"} className={styles[placement]} onOpenChange={onOpenChange} />
  );
}
