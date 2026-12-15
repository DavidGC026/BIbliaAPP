let online = typeof navigator === "undefined" || navigator.onLine !== false;

export function getIsOnline() {
  return online;
}
export function setIsOnline(value: boolean) {
  const reconnected = !online && value;
  online = value;
  if (reconnected) {
    void import('@/lib/offline/verseRepair').then(m => m.repairCachedBibles()).catch(() => {});
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => setIsOnline(true));
  window.addEventListener("offline", () => setIsOnline(false));
}
