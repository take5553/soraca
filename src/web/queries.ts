// サーバーのデータ（TanStack Query）。変更が終わると main.tsx の MutationCache がすべてのクエリを読み直す
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { call, client } from "./api";

export const useDecks = () =>
  useQuery({
    queryKey: ["decks"],
    queryFn: () => call(client.decks.$get()),
  });

export const useDeck = (id: string) =>
  useQuery({
    queryKey: ["deck", id],
    queryFn: () => call(client.decks[":id"].$get({ param: { id } })),
    retry: false, // 見つからない（404）ときに何度も問い合わせない
  });

export type Deck = NonNullable<ReturnType<typeof useDeck>["data"]>;
export type Card = Deck["cards"][number];

export const useCreateDeck = () =>
  useMutation({
    mutationFn: (name: string) => call(client.decks.$post({ json: { name } })),
  });

export const useRenameDeck = () =>
  useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      call(client.decks[":id"].$patch({ param: { id }, json: { name } })),
  });

export const useDeleteDeck = () =>
  useMutation({
    mutationFn: (id: string) =>
      call(client.decks[":id"].$delete({ param: { id } })),
  });

export const useAddCard = (deckId: string) =>
  useMutation({
    mutationFn: (json: { front: string; back: string }) =>
      call(client.decks[":id"].cards.$post({ param: { id: deckId }, json })),
  });

export const useUpdateCard = () =>
  useMutation({
    mutationFn: ({
      id,
      ...json
    }: {
      id: string;
      front: string;
      back: string;
    }) => call(client.cards[":id"].$patch({ param: { id }, json })),
  });

export const useDeleteCard = () =>
  useMutation({
    mutationFn: (id: string) =>
      call(client.cards[":id"].$delete({ param: { id } })),
  });

// 暗記済みの切り替えは画面にすぐ反映する（学習中に続けて押しても今の状態から切り替える）
export function useSetLearned(deckId: string) {
  const queryClient = useQueryClient();
  const key = ["deck", deckId];
  return useMutation({
    mutationFn: ({ id, learned }: { id: string; learned: boolean }) =>
      call(client.cards[":id"].$patch({ param: { id }, json: { learned } })),
    onMutate: async ({ id, learned }) => {
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<Deck>(
        key,
        (deck) =>
          deck && {
            ...deck,
            cards: deck.cards.map((c) => (c.id === id ? { ...c, learned } : c)),
          },
      );
    },
  });
}
