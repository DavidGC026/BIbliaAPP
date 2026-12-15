export type NativeEventSubscription = { remove(): void };

// La ventana conserva JavaScript al minimizarse. El foco permite retomar
// una cola pendiente si la aplicación había sido suspendida por el sistema.
export const AppState = {
  currentState: "active",
  addEventListener(
    _event: string,
    listener: (state: string) => void,
  ): NativeEventSubscription {
    const resume = () => listener("active");
    window.addEventListener("focus", resume);
    return { remove: () => window.removeEventListener("focus", resume) };
  },
};
