import { useLiveData, type BoardData } from "../ConsoleData";

export type LiveBoardData = BoardData;

export function useLiveBoard() {
  const { board, error, loading } = useLiveData();
  return { data: board, error: error ? new Error(error) : null, loading };
}
