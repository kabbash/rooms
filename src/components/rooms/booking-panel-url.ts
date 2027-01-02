export function getBookRoomId(search: string): string | null {
  return new URLSearchParams(search).get("book");
}

export function updateBookRoomParam(search: string, roomId: string | null): string {
  const params = new URLSearchParams(search);
  if (roomId) params.set("book", roomId);
  else params.delete("book");
  return params.toString();
}
