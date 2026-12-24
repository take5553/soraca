// サーバーのデータ（TanStack Query）。変更が終わるとすべてのクエリを読み直す（createQueryClient）
import {
  type Mutation,
  MutationCache,
  matchMutation,
  QueryClient,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import type { CardStatus } from "../shared/schema";
import { ApiError, call, client } from "./api";
import { authClient } from "./auth";
import { guestApi, useIsGuest } from "./guest";

export const isStatus = (m: Parameters<typeof matchMutation>[1]) =>
  matchMutation({ mutationKey: statusKey }, m);

// 変更が終わったら（成功しても失敗しても）すべてのクエリを読み直す。保存に失敗したら知らせる。
// 状態（未暗記・苦手・暗記済み）の切り替えは知らせず未送信の一覧に残し（Unsent.tsx）、読み直しは後ろに続きがなくなってから
// にする（途中で読み直すと、まだ送っていない切り替えが画面から一時的に消える）
export function createQueryClient() {
  const queryClient: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      onError: (e, _vars, _context, m) => {
        if (!isStatus(m)) alert(`保存に失敗しました: ${e.message}`);
      },
      onSettled: (_data, _error, _vars, _context, m) => {
        if (
          isStatus(m) &&
          queryClient.isMutating({ mutationKey: statusKey }) > 1
        )
          return;
        return queryClient.invalidateQueries();
      },
    }),
  });
  setStatusDefaults(queryClient);
  return queryClient;
}

// ゲスト（guest.ts）はサーバーの代わりに sessionStorage を読み書きする。キャッシュがログイン中のユーザーの
// データと混ざらないよう、キーの先頭に "guest" を付ける
const keyFor = (guest: boolean, key: unknown[]) =>
  guest ? ["guest", ...key] : key;

export const useDecks = () => {
  const guest = useIsGuest();
  return useQuery({
    queryKey: keyFor(guest, ["decks"]),
    queryFn: guest ? guestApi.listDecks : () => call(client.decks.$get()),
  });
};

export const useDeck = (id: string) => {
  const guest = useIsGuest();
  return useQuery({
    queryKey: keyFor(guest, ["deck", id]),
    queryFn: guest
      ? () => guestApi.getDeck(id)
      : () => call(client.decks[":id"].$get({ param: { id } })),
    retry: false, // 見つからない（404）ときに何度も問い合わせない
  });
};

export type Deck = NonNullable<ReturnType<typeof useDeck>["data"]>;
export type Card = Deck["cards"][number];

export const useCreateDeck = () => {
  const guest = useIsGuest();
  return useMutation({
    mutationFn: guest
      ? guestApi.createDeck
      : (name: string) => call(client.decks.$post({ json: { name } })),
  });
};

export const useRenameDeck = () => {
  const guest = useIsGuest();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      guest
        ? guestApi.renameDeck(id, name)
        : call(client.decks[":id"].$patch({ param: { id }, json: { name } })),
  });
};

export const useDeleteDeck = () => {
  const guest = useIsGuest();
  return useMutation({
    mutationFn: (id: string) =>
      guest
        ? guestApi.deleteDeck(id)
        : call(client.decks[":id"].$delete({ param: { id } })),
  });
};

export const useAddCard = (deckId: string) => {
  const guest = useIsGuest();
  return useMutation({
    mutationFn: (json: { front: string; back: string }) =>
      guest
        ? guestApi.addCard(deckId, json)
        : call(
            client.decks[":id"].cards.$post({ param: { id: deckId }, json }),
          ),
  });
};

export const useUpdateCard = () => {
  const guest = useIsGuest();
  return useMutation({
    mutationFn: ({
      id,
      ...json
    }: {
      id: string;
      front: string;
      back: string;
    }) =>
      guest
        ? guestApi.updateCard(id, json)
        : call(client.cards[":id"].$patch({ param: { id }, json })),
  });
};

export const useDeleteCard = () => {
  const guest = useIsGuest();
  return useMutation({
    mutationFn: (id: string) =>
      guest
        ? guestApi.deleteCard(id)
        : call(client.cards[":id"].$delete({ param: { id } })),
  });
};

// 状態（未暗記・苦手・暗記済み）の切り替え（docs/adr/0007・0023）。画面にはすぐ反映し、送信は裏で 1 件ずつ順番に行う。
// 通信エラー・5xx は最大 10 回送り直し、オフラインの間は待つ。送れなかったものは「未送信」として
// 残し（Unsent.tsx）、ページを閉じても localStorage に残す（main.tsx）
export const statusKey = ["status"];

// 未送信の一覧に出すため、デッキ名とカードの表も持たせる。userId は端末に残した未送信を
// 別のユーザーに見せないため（Unsent.tsx）
export type StatusVars = {
  userId: string;
  id: string;
  status: CardStatus;
  deckId: string;
  deckName: string;
  front: string;
};

// 復元した未送信も同じ設定で送れるよう、QueryClient に登録する
export function setStatusDefaults(queryClient: QueryClient) {
  // 送れたものは消す（送れなかったものを残すため gcTime を無限にしている）
  queryClient.getMutationCache().subscribe((e) => {
    if (
      e.type === "updated" &&
      e.action.type === "success" &&
      matchMutation({ mutationKey: statusKey }, e.mutation)
    )
      queryClient.getMutationCache().remove(e.mutation);
  });
  queryClient.setMutationDefaults<void, Error, StatusVars>(statusKey, {
    mutationFn: ({ id, status }) =>
      call(client.cards[":id"].$patch({ param: { id }, json: { status } })),
    scope: { id: "status" },
    gcTime: Number.POSITIVE_INFINITY, // 送れなかったものを一覧で再送信・破棄を選ぶまで残す
    // 4xx は送り直しても変わらないので諦める
    retry: (count, e) =>
      count < 10 &&
      !(e instanceof ApiError && e.status !== undefined && e.status < 500),
    onMutate: async (vars) => {
      // 同じカードの未送信は新しい切り替えで置き換える
      for (const m of findStatus(queryClient, "error"))
        if (m.state.variables?.id === vars.id)
          queryClient.getMutationCache().remove(m);
      const key = ["deck", vars.deckId];
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<Deck>(
        key,
        (deck) =>
          deck && {
            ...deck,
            cards: deck.cards.map((c) =>
              c.id === vars.id ? { ...c, status: vars.status } : c,
            ),
          },
      );
    },
  });
}

export const findStatus = (
  queryClient: QueryClient,
  status?: "pending" | "error",
) =>
  queryClient
    .getMutationCache()
    .findAll({ mutationKey: statusKey, status }) as Mutation<
    void,
    Error,
    StatusVars
  >[];

// ゲストはすぐ保存できるので、送り直し・未送信の仕組みを通さない（未送信は localStorage に残り、
// あとでログイン中のユーザーとして送られうるため）
export function useSetStatus() {
  const guest = useIsGuest();
  const userId = authClient.useSession().data?.user.id ?? "";
  const { mutate } = useMutation<void, Error, StatusVars>({
    mutationKey: statusKey,
  });
  const { mutate: mutateGuest } = useMutation({
    mutationFn: ({ id, status }: { id: string; status: CardStatus }) =>
      guestApi.updateCard(id, { status }),
  });
  return (
    deck: { id: string; name: string },
    card: Card,
    status: CardStatus,
  ) =>
    guest
      ? mutateGuest({ id: card.id, status })
      : mutate({
          userId,
          id: card.id,
          status,
          deckId: deck.id,
          deckName: deck.name,
          front: card.front,
        });
}

// 苦手・暗記済みのボタンは押すたびにその状態を付け外しする。付けると他方は外れ、外すと未暗記に戻る
export const toggleStatus = (card: Card, status: "weak" | "learned") =>
  card.status === status ? "unlearned" : status;
