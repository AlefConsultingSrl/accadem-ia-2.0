export function accademViteBase(mode: string): string {
  return mode === "development" ? "/accadem/" : "/";
}

export function accademRouterBasename(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/$/, "");
  return trimmed.length > 0 ? trimmed : "/";
}
