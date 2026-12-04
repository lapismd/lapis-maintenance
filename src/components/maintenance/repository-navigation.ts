import { getContext, setContext } from "svelte";
const key = Symbol("maintenance-repository-navigation");
type Navigate = (repository: string) => void;
export function provideRepositoryNavigation(navigate: Navigate) {
  setContext(key, navigate);
}
export function repositoryNavigation() {
  return getContext<Navigate | undefined>(key);
}
export function repositoryHref(repository: string) {
  const [owner = "", name = ""] = repository.split("/");
  return `#repo/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
}
export function navigateRepository(
  event: MouseEvent,
  repository: string,
  navigate?: Navigate,
) {
  if (
    !navigate ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  navigate(repository);
}
